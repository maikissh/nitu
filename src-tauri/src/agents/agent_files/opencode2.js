import { request } from 'node:http';

const NAMES = {
  'session.execution.started': 'UserPromptSubmit',
  'session.execution.succeeded': 'Stop',
  'session.execution.failed': 'StopFailure',
  'session.execution.interrupted': 'Interrupt',
  'permission.asked': 'PermissionRequest',
  'permission.replied': 'PostToolUse',
  'form.created': 'PermissionRequest',
  'form.replied': 'PostToolUse',
  'form.cancelled': 'PostToolUse',
};

export default {
  id: 'nitu',
  async setup(ctx) {
    const address = process.env.NITU_HOOK_ADDRESS;
    const code = process.env.NITU_HOOK_CODE;
    if (!address || !code) {
      return;
    }
    const stop = new AbortController();
    const children = new Map();

    const isChild = async (sessionID) => {
      if (!children.has(sessionID)) {
        const session = await ctx.session.get({ sessionID }).catch(() => null);
        children.set(sessionID, Boolean(session?.parentID ?? session?.data?.parentID));
      }
      return children.get(sessionID);
    };

    const follow = async () => {
      for await (const event of ctx.event.subscribe({ signal: stop.signal })) {
        const sessionID = event.data?.sessionID ?? event.data?.form?.sessionID;
        if (event.type === 'session.created') {
          children.set(sessionID, Boolean(event.data.parentID));
        }
        const name = NAMES[event.type];
        if (!name || !sessionID) {
          continue;
        }
        const agent_id = (await isChild(sessionID)) ? sessionID : undefined;
        await post(address, code, JSON.stringify({ hook_event_name: name, sessionID, agent_id }));
      }
    };
    follow().catch(() => undefined);
    return () => stop.abort();
  },
};

function post(address, code, body) {
  return new Promise((done) => {
    const headers = { Authorization: `Bearer ${code}`, 'Content-Length': Buffer.byteLength(body) };
    const sent = request(`http://${address}`, { method: 'POST', headers, timeout: 1500 }, (answer) =>
      answer.resume(),
    );
    sent.on('timeout', () => sent.destroy());
    sent.on('error', () => undefined);
    sent.on('close', done);
    sent.end(body);
  });
}
