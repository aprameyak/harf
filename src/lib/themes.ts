export const THEME_KEY = "harf-theme";
export const THEMES = [
    { id: "teal", label: "Teal", swatch: "#1a6b5a" },
    { id: "indigo", label: "Indigo", swatch: "#4338ca" },
    { id: "rose", label: "Rose", swatch: "#b0314d" },
    { id: "slate", label: "Slate", swatch: "#334155" },
];
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t&&/^[a-z]+$/.test(t))document.documentElement.setAttribute("data-theme",t)}catch(e){}`;
