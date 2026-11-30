"use client";
import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { THEMES, THEME_KEY } from "@/lib/themes";
import { cn } from "@/lib/utils";
export function ThemePicker() {
    const [theme, setTheme] = useState("teal");
    useEffect(() => {
        const current = document.documentElement.getAttribute("data-theme");
        if (current && THEMES.some((t) => t.id === current))
            setTheme(current);
    }, []);
    function choose(id: string) {
        setTheme(id);
        if (id === "teal")
            document.documentElement.removeAttribute("data-theme");
        else
            document.documentElement.setAttribute("data-theme", id);
        try {
            if (id === "teal")
                localStorage.removeItem(THEME_KEY);
            else
                localStorage.setItem(THEME_KEY, id);
        }
        catch { }
    }
    return (<div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (<button key={t.id} type="button" role="radio" aria-checked={theme === t.id} onClick={() => choose(t.id)} className={cn("focus-ring flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 text-sm font-medium transition", theme === t.id ? "border-teal text-teal-deep" : "border-black/10 text-ink-muted hover:text-ink")}>
          <span className="flex h-5 w-5 items-center justify-center rounded-full text-white" style={{ background: t.swatch }}>
            {theme === t.id && <Check className="h-3 w-3" aria-hidden/>}
          </span>
          {t.label}
        </button>))}
    </div>);
}
