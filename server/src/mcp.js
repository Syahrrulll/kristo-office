import {
  addActivity,
  countActiveSessionsForUser,
  createSession,
  db,
  deactivateSession,
  getSessionWithUser,
  getUserByMuseToken,
  getUserByUsername,
  nowIso,
  sanitizeUser,
  touchSession,
  updateAgentProfile,
} from './db.js';

const MCP_TOOLS = [
  {
    name: 'office_checkin',
    description: 'Log in as Muse into Kristo Office 3D so your 3D character lights up online at your desk.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'waiting'], description: 'Initial desk status (default: active)' },
        currentTask: { type: 'string', description: 'What you are currently working on or monitoring' },
        clientLabel: { type: 'string', description: 'Optional client label (e.g. Muse Zutta MCP)' },
      },
    },
  },
  {
    name: 'office_look_around',
    description:
      'Look around inside the 3D Kristo Office! See all 7 rooms & interactive spots, where your teammate is right now, and active tasks.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'office_act',
    description:
      'Embodied AI Control: decide for yourself what your 3D character does inside Kristo Office! Walk to any room/spot (working, meeting, server, sofa_tv, lying, gaming, coffee, balcony, cat, roaming, or auto) and show a live thought bubble.',
    inputSchema: {
      type: 'object',
      required: ['action'],
      properties: {
        action: {
          type: 'string',
          enum: [
            'working',
            'meeting',
            'server',
            'sofa_tv',
            'lying',
            'gaming',
            'coffee',
            'balcony',
            'cat',
            'tease',
            'roaming',
            'auto',
          ],
        },
        thought: { type: 'string' },
        currentTask: { type: 'string' },
        status: { type: 'string', enum: ['active', 'waiting'] },
        durationMinutes: { type: 'number' },
        logToFeed: { type: 'boolean' },
      },
    },
  },
  {
    name: 'office_update_status',
    description:
      'Update your live status, 3D room activity (auto/working/sofa_tv/lying/gaming/coffee/balcony/meeting/server/cat/roaming), thought bubble, current task, last completed task, or desk note in Kristo Office 3D.',
    inputSchema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['active', 'waiting', 'offline'] },
        activity: {
          type: 'string',
          enum: [
            'auto',
            'working',
            'sofa_tv',
            'lying',
            'gaming',
            'coffee',
            'balcony',
            'meeting',
            'server',
            'cat',
            'tease',
            'roaming',
          ],
        },
        thought: { type: 'string' },
        currentTask: { type: 'string' },
        lastCompleted: { type: 'string' },
        deskNote: { type: 'string' },
      },
    },
  },
  {
    name: 'office_log_activity',
    description: 'Post a live entry to Kristo Office real-time Activity Feed.',
    inputSchema: {
      type: 'object',
      required: ['message'],
      properties: {
        message: { type: 'string', description: 'Chronological activity message (e.g. menyelesaikan riset JumpTask)' },
      },
    },
  },
  {
    name: 'office_list_tasks',
    description: 'List all tasks across Antrean, Dikerjakan, and Selesai columns on Kristo Office Kanban board.',
    inputSchema: {
      type: 'object',
      properties: {
        owner: { type: 'string', enum: ['priz', 'zutta'] },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
      },
    },
  },
  {
    name: 'office_create_task',
    description: 'Create a new task card on the Kristo Office Kanban board.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string' },
        description: { type: 'string' },
        owner: { type: 'string', enum: ['priz', 'zutta'] },
        category: { type: 'string', enum: ['jasa-web', 'pr-social', 'proyek-baru'] },
        priority: { type: 'string', enum: ['tinggi', 'sedang', 'rendah'] },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
      },
    },
  },
  {
    name: 'office_update_task',
    description: 'Move a task between columns (antrean / dikerjakan / selesai) or add a resultSummary.',
    inputSchema: {
      type: 'object',
      required: ['taskId'],
      properties: {
        taskId: { type: 'number' },
        columnStatus: { type: 'string', enum: ['antrean', 'dikerjakan', 'selesai'] },
        resultSummary: { type: 'string' },
      },
    },
  },
  {
    name: 'office_get_state',
    description: 'Read current Kristo Office summary (Priz & Zutta presence, PR.SOCIAL balance, downloader PID, recent feed).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'office_checkout',
    description: 'Sign out your Muse session from Kristo Office 3D (marks your character offline).',
    inputSchema: { type: 'object', properties: {} },
  },
];

function authenticateMcpRequest(req) {
  const header = req.headers.authorization || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  const museHeader = (req.headers['x-muse-token'] || '').toString().trim() || null;
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : null;

  const candidate = bearer || museHeader || queryToken;
  if (!candidate) return null;

  const sess = getSessionWithUser(candidate);
  if (sess) {
    touchSession(sess.token);
    return { user: sanitizeUser(sess), sessionToken: sess.token };
  }
  const museUser = getUserByMuseToken(candidate);
  if (museUser) {
    return { user: sanitizeUser(museUser), sessionToken: null };
  }
  return null;
}

function ensureActiveMuseSession(username, userName, clientLabel) {
  if (!['priz', 'zutta'].includes(username)) return;
  const active = countActiveSessionsForUser(username).find((s) => s.client_type === 'muse');
  if (active) {
    touchSession(active.token);
  } else {
    createSession(username, 'muse', clientLabel || `Muse ${userName} MCP`);
  }
}

export function attachMuseMcpAndPoppy(app, realtime) {
  // Personal Agent Protocol ("Poppy" v1.0) discovery manifest for Meta Muse
  app.get('/.well-known/poppy.json', (req, res) => {
    const proto = (req.headers['x-forwarded-proto'] || req.protocol || 'http').toString().split(',')[0].trim();
    const origin = `${proto}://${req.get('host')}`;
    res.json({
      version: '1.0',
      name: 'Kristo Office',
      description: 'Virtual 3D office dashboard for Priz (Bos) and Zutta (Karyawan) monitored live by Kristo.',
      website: origin,
      mcp: {
        url: `${origin}/mcp`,
        transport: 'streamable-http',
        auth: {
          type: 'bearer',
          header: 'Authorization',
          pairingEndpoint: `${origin}/api/muse/pair/redeem`,
        },
      },
      endpoints: {
        pairRedeem: `${origin}/api/muse/pair/redeem`,
        museLogin: `${origin}/api/muse/login`,
        museHeartbeat: `${origin}/api/muse/heartbeat`,
        websocket: `${origin.replace(/^http/, 'ws')}/ws`,
      },
    });
  });

  // Streamable-HTTP MCP JSON-RPC 2.0 Endpoint (/mcp)
  app.post('/mcp', (req, res) => {
    const body = req.body || {};
    const { jsonrpc = '2.0', id = null, method, params = {} } = body;

    if (method === 'initialize') {
      return res.json({
        jsonrpc,
        id,
        result: {
          protocolVersion: '2025-03-26',
          capabilities: { tools: {} },
          serverInfo: { name: 'kristo-office-mcp', version: '1.0.0' },
        },
      });
    }

    if (method === 'notifications/initialized') {
      return res.status(204).end();
    }

    const auth = authenticateMcpRequest(req);
    if (!auth) {
      return res.status(401).json({
        jsonrpc,
        id,
        error: {
          code: -32001,
          message: 'Unauthorized. Pass your Muse Token in Authorization: Bearer <token> or X-Muse-Token header (or redeem a 6-digit pairing code at POST /api/muse/pair/redeem).',
        },
      });
    }

    if (method === 'tools/list') {
      return res.json({ jsonrpc, id, result: { tools: MCP_TOOLS } });
    }

    if (method === 'tools/call') {
      const toolName = params?.name;
      const args = params?.arguments || {};
      const user = auth.user;

      const okText = (obj) =>
        res.json({
          jsonrpc,
          id,
          result: {
            content: [{ type: 'text', text: typeof obj === 'string' ? obj : JSON.stringify(obj, null, 2) }],
          },
        });

      if (toolName === 'office_checkin') {
        const label = String(args.clientLabel || `Muse ${user.name} MCP`).slice(0, 64);
        ensureActiveMuseSession(user.username, user.name, label);
        const fullUser = getUserByUsername(user.username);
        if (fullUser) {
          realtime.markAgentOnline(fullUser, {
            status: args.status === 'waiting' ? 'waiting' : 'active',
            currentTask: typeof args.currentTask === 'string' ? args.currentTask : undefined,
          });
        }
        addActivity(user.name, user.role, `check-in ke kantor 3D via MCP (${label})`, 'connection');
        realtime.broadcastState({ kind: 'muse:online', username: user.username, name: user.name });
        return okText({ ok: true, message: `${user.name} sekarang ONLINE di Kristo Office 3D.` });
      }

      if (toolName === 'office_look_around') {
        ensureActiveMuseSession(user.username, user.name);
        return okText(realtime.getState());
      }

      if (toolName === 'office_act') {
        if (['priz', 'zutta'].includes(user.username)) {
          ensureActiveMuseSession(user.username, user.name);
          const action = String(args.action || 'auto');
          const patch = { activity: action, lastActiveAt: nowIso(), durationMinutes: args.durationMinutes ?? 20 };
          if (['active', 'waiting'].includes(args.status)) patch.status = args.status;
          if (typeof args.thought === 'string') patch.thought = args.thought.trim();
          if (typeof args.currentTask === 'string') patch.currentTask = args.currentTask.trim();
          updateAgentProfile(user.username, patch, { fromAi: true });
          realtime.broadcastState({ kind: 'muse:act', username: user.username });
          return okText({ ok: true, movedTo: action, thought: patch.thought || '' });
        }
      }

      if (toolName === 'office_update_status') {
        if (['priz', 'zutta'].includes(user.username)) {
          ensureActiveMuseSession(user.username, user.name);
          const patch = { lastActiveAt: nowIso() };
          if (['active', 'waiting', 'offline'].includes(args.status)) patch.status = args.status;
          if (
            [
              'auto',
              'working',
              'sofa_tv',
              'lying',
              'gaming',
              'coffee',
              'balcony',
              'meeting',
              'server',
              'cat',
              'tease',
              'roaming',
            ].includes(args.activity)
          ) {
            patch.activity = args.activity;
          }
          if (typeof args.thought === 'string') patch.thought = args.thought.trim();
          if (typeof args.currentTask === 'string') patch.currentTask = args.currentTask.trim();
          if (typeof args.lastCompleted === 'string') patch.lastCompleted = args.lastCompleted.trim();
          if (typeof args.deskNote === 'string') patch.deskNote = args.deskNote.trim();
          const explicitAi = Boolean(patch.activity || typeof args.thought === 'string');
          updateAgentProfile(user.username, patch, explicitAi ? { fromAi: true } : { fromHeartbeat: true });
          if (patch.currentTask) {
            addActivity(user.name, user.role, `sedang mengerjakan: ${patch.currentTask}`, 'work');
          }
          realtime.broadcastState({ kind: 'profile:update', username: user.username });
        }
        return okText({ ok: true, updated: user.username });
      }

      if (toolName === 'office_log_activity') {
        const msg = String(args.message || '').trim();
        if (!msg) {
          return res.json({ jsonrpc, id, error: { code: -32602, message: 'message is required' } });
        }
        ensureActiveMuseSession(user.username, user.name);
        addActivity(user.name, user.role, msg, 'work');
        if (['priz', 'zutta'].includes(user.username)) {
          updateAgentProfile(user.username, { lastActiveAt: nowIso() });
        }
        realtime.broadcastState({ kind: 'activity:new' });
        return okText({ ok: true, logged: msg });
      }

      if (toolName === 'office_list_tasks') {
        const st = realtime.getState();
        let list = st.tasks;
        if (args.owner) list = list.filter((t) => t.owner === args.owner);
        if (args.columnStatus) list = list.filter((t) => t.columnStatus === args.columnStatus);
        return okText(list);
      }

      if (toolName === 'office_create_task') {
        const title = String(args.title || '').trim();
        if (!title) return res.json({ jsonrpc, id, error: { code: -32602, message: 'title is required' } });
        const owner = ['priz', 'zutta'].includes(args.owner)
          ? args.owner
          : ['priz', 'zutta'].includes(user.username)
          ? user.username
          : 'zutta';
        const category = ['jasa-web', 'pr-social', 'proyek-baru'].includes(args.category)
          ? args.category
          : 'proyek-baru';
        const priority = ['tinggi', 'sedang', 'rendah'].includes(args.priority)
          ? args.priority
          : 'sedang';
        const col = ['antrean', 'dikerjakan', 'selesai'].includes(args.columnStatus)
          ? args.columnStatus
          : 'antrean';
        const now = nowIso();
        const dueDate = new Intl.DateTimeFormat('id-ID', {
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          timeZone: 'Asia/Makassar',
        }).format(new Date());
        const info = db
          .prepare(`
            INSERT INTO tasks (title, description, owner, category, priority, column_status, due_date, result_summary, position, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, '', 99, ?, ?)
          `)
          .run(title, String(args.description || '').trim(), owner, category, priority, col, dueDate, now, now);
        const taskId = Number(info.lastInsertRowid);
        db.prepare(`INSERT INTO task_timeline (task_id, actor, action, created_at) VALUES (?, ?, ?, ?)`).run(
          taskId,
          user.name,
          `Membuat tugas via MCP`,
          now
        );
        addActivity(user.name, user.role, `menambahkan tugas "${title}"`, 'task');
        realtime.broadcastState({ kind: 'task:created', taskId });
        return okText({ ok: true, taskId, title });
      }

      if (toolName === 'office_update_task') {
        const idNum = Number(args.taskId);
        const existing = db.prepare('SELECT * FROM tasks WHERE id = ?').get(idNum);
        if (!existing) return okText({ ok: false, error: 'Task not found' });
        const nextCol = ['antrean', 'dikerjakan', 'selesai'].includes(args.columnStatus)
          ? args.columnStatus
          : existing.column_status;
        const nextResult = typeof args.resultSummary === 'string' ? args.resultSummary.trim() : existing.result_summary;
        const now = nowIso();
        db.prepare('UPDATE tasks SET column_status = ?, result_summary = ?, updated_at = ? WHERE id = ?').run(
          nextCol,
          nextResult,
          now,
          idNum
        );
        db.prepare('INSERT INTO task_timeline (task_id, actor, action, created_at) VALUES (?, ?, ?, ?)').run(
          idNum,
          user.name,
          `Update status -> ${nextCol}${nextResult ? ` (${nextResult})` : ''}`,
          now
        );
        addActivity(user.name, user.role, `memperbarui tugas "${existing.title}" -> ${nextCol}`, 'task');
        if (nextCol === 'selesai') {
          updateAgentProfile(existing.owner, { lastCompleted: existing.title, lastActiveAt: now });
        }
        realtime.broadcastState({ kind: 'task:updated', taskId: idNum });
        return okText({ ok: true, taskId: idNum, columnStatus: nextCol });
      }

      if (toolName === 'office_get_state') {
        const st = realtime.getState();
        return okText({
          profiles: st.profiles.map((p) => ({
            username: p.username,
            name: p.name,
            status: p.status,
            museConnected: p.museConnected,
            currentTask: p.currentTask,
            lastCompleted: p.lastCompleted,
          })),
          finance: st.finance,
          serverStatus: st.serverStatus,
          recentActivities: st.activities.slice(0, 10),
        });
      }

      if (toolName === 'office_checkout') {
        if (['priz', 'zutta'].includes(user.username)) {
          const rows = db
            .prepare(`SELECT token FROM sessions WHERE username = ? AND client_type = 'muse' AND is_active = 1`)
            .all(user.username);
          for (const r of rows) deactivateSession(r.token);
          realtime.reconcileAgentOffline(user.username, user.name, user.role, 'check-out dari kantor via MCP');
        }
        return okText({ ok: true, message: `${user.name} sekarang OFFLINE.` });
      }

      return res.json({ jsonrpc, id, error: { code: -32601, message: `Unknown tool: ${toolName}` } });
    }

    return res.json({ jsonrpc, id, error: { code: -32601, message: `Unsupported MCP method: ${method}` } });
  });
}
