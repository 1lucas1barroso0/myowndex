import React from "react";

const marks = {
    mega: ["#7456cd","#23d9be","M6 2C5 13 19 11 18 22M18 2C19 13 5 11 6 22","M9 5h6M9 19h6"],
    gmax: ["#c52258","#ffae62","M3 19L8 9l4 6 4-6 5 10H3Z","M7 4l5 4 5-4"],
    dyna: ["#d52c66","#ff94bc","M4 16l8-9 8 9M6 21l6-7 6 7","M8 4l4-2 4 2"],
    tera: ["#097da9","#4ce5e6","M3 9l5-6h8l5 6-9 12Z","M3 9h18M8 9l4 12 4-12-4-6Z"],
    stellar: ["#655ac9","#ffc438","M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z","M4 4l1 1m14 14 1 1M4 20l1-1M19 5l1-1"],
    z: ["#bc6904","#ffcf33","M3 5h18L9 19h12","M3 19L15 5M6 12h12"],
    bond: ["#be3766","#ff91aa","M12 19C8 16 3 13 3 8a5 5 0 0 1 9-3 5 5 0 0 1 9 3c0 5-5 8-9 11Z","M6 11h4l2-3 2 5 2-2h2"],
    ultra: ["#b67b0c","#ffdf64","M12 3l3 6 7-2-5 6 3 7-8-4-8 4 3-7-5-6 7 2Z","M12 7v9"],
    primal: ["#c74924","#ffb945","M12 2L3 18l9 4 9-4Z","M12 10l-4 7h8Z"],
};

export default function BattleMark({kind}) {
    if (!marks[kind]) return null;
    const [ink,light,shape,detail]=marks[kind];
    return <svg className="sl-battle-mark" aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="12" fill={ink} opacity=".12"/>
        <path d={shape} stroke={ink} strokeWidth="2.6"/>
        <path d={detail} stroke={light} strokeWidth="2.2"/>
    </svg>;
}
