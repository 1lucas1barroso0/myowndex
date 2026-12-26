import { gunzipSync, strFromU8 } from "fflate";
import open from "../data/meta-leituras-open.json" with { type: "json" };
import restricted from "../data/meta-leituras-restricted.json" with { type: "json" };

const decoded = new Map();

export function metaEvidence(openRoster) {
    const payload = openRoster ? open : restricted;
    if (!decoded.has(payload)) {
        const bytes = Uint8Array.from(atob(payload), char => char.charCodeAt(0));
        decoded.set(payload, JSON.parse(strFromU8(gunzipSync(bytes))));
    }
    return decoded.get(payload);
}
