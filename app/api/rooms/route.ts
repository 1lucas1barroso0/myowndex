import { SEM_LENDAS_CURRENT_RULES } from "../../../src/core/semLendasFormat.js";
import { normalizeRoomSnapshot, updateSemLendasRoomSnapshot } from "../../../src/core/room.js";
import {
  appendRoomEvent,
  assertStateSize,
  createInitialRoomState,
  createRoomCode,
  createSecret,
  ensureRoomSchema,
  getBindings,
  hashSecret,
  noStoreJson,
  requireCurrentRoomProtocol,
  routeError,
  safeText,
} from "../../../server/rooms";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const protocolError = requireCurrentRoomProtocol(request);
  if (protocolError) return protocolError;
  try {
    await ensureRoomSchema();
    const payload = await request.json().catch(() => ({})) as {
      title?: string;
      narratorName?: string;
      snapshot?: Record<string, unknown>;
    };
    const title = safeText(payload.title, 80) || "Nova aventura";
    const narratorName = safeText(payload.narratorName, 32) || "Narrador";
    const narratorKey = createSecret("gm");
    const inviteCode = createSecret("join");
    const narratorHash = await hashSecret(narratorKey);
    const inviteHash = await hashSecret(inviteCode);
    let snapshot = payload.snapshot && typeof payload.snapshot === "object"
      ? { ...createInitialRoomState(title), ...payload.snapshot, title }
      : createInitialRoomState(title);
    if ("semLendas" in snapshot && snapshot.semLendas != null) {
      try {
        const normalized = normalizeRoomSnapshot({ ...snapshot, semLendas: { ...(snapshot.semLendas as object), rules: SEM_LENDAS_CURRENT_RULES } });
        if (normalized.phase !== "intervalo" || normalized.battleStarted || normalized.semLendasUsed.length) {
          throw new RangeError("Prepare a partida antes de começar a batalha.");
        }
        snapshot = updateSemLendasRoomSnapshot({ ...normalized, tokens: [], benchTokens: [] }, normalized);
      } catch (error) {
        return noStoreJson({ error: error instanceof Error ? error.message : "Inscrição Sem Lendas inválida." }, { status: 400 });
      }
    }
    assertStateSize(snapshot);

    const { db } = getBindings();
    let code = "";
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = createRoomCode();
      const existing = await db.prepare("SELECT code FROM rooms WHERE code = ? LIMIT 1")
        .bind(candidate)
        .first();
      if (!existing) {
        code = candidate;
        break;
      }
    }
    if (!code) throw new Error("Não conseguimos abrir uma nova aventura agora. Tente novamente.");

    await db.prepare(
      `INSERT INTO rooms
        (code, title, narrator_secret_hash, invite_secret_hash, state_json)
       VALUES (?, ?, ?, ?, ?)`,
    ).bind(code, title, narratorHash, inviteHash, JSON.stringify(snapshot)).run();
    await appendRoomEvent({
      code,
      auth: { role: "narrator", playerId: null, displayName: narratorName },
      type: "system",
      payload: { text: `A aventura “${title}” começou.` },
    });

    return noStoreJson({
      code,
      narratorKey,
      inviteCode,
      role: "narrator",
      revision: 0,
      snapshot,
    }, { status: 201 });
  } catch (error) {
    return routeError(error);
  }
}
