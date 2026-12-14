"use client";
import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { Check } from "lucide-react";
import { THEMES, THEME_KEY } from "@/lib/themes";
import { cn } from "@/lib/utils";
export function ThemePicker() {
    const [theme, setTheme] = useState("teal");
    const refs = useRef<(HTMLButtonElement | null)[]>([]);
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
    function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
        let target: number | null = null;
        if (e.key === "ArrowRight" || e.key === "ArrowDown") target = index + 1;
        else if (e.key === "ArrowLeft" || e.key === "ArrowUp") target = index - 1;
        else if (e.key === "Home") target = 0;
        else if (e.key === "End") target = THEMES.length - 1;
        if (target === null) return;
        e.preventDefault();
        const i = (target + THEMES.length) % THEMES.length;
        refs.current[i]?.focus();
        choose(THEMES[i].id);
    }
    return (<div className="flex flex-wrap gap-3" role="radiogroup" aria-label="Theme">
      {THEMES.map((t, index) => (<button key={t.id} type="button" role="radio" aria-checked={theme === t.id} aria-label={`Switch to ${t.label} theme`} ref={(el) => { refs.current[index] = el; }} onClick={() => choose(t.id)} onKeyDown={(e) => onKeyDown(e, index)} className={cn("focus-ring flex items-center gap-2 rounded-2xl border bg-white px-3 py-2 text-sm font-medium transition", theme === t.id ? "border-teal text-teal-deep" : "border-black/10 text-ink-muted hover:text-ink")}>
          <span aria-hidden="true" className="flex h-5 w-5 items-center justify-center rounded-full text-white" style={{ background: t.swatch }}>
            {theme === t.id && <Check className="h-3 w-3" aria-hidden/>}
          </span>
          {t.label}
        </button>))}
    </div>);
}
