"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Globe, Sparkles } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocale } from "@/context/LocaleContext";
import { isLocale, localeNames } from "@/lib/i18n";

export function Header() {
  const pathname = usePathname();
  const { locale, setLocale, messages: { shared } } = useLocale();
  const navItems = [
    { href: "/", label: shared.home },
    { href: "/text-ai-assistants", label: shared.app },
  ];

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded"
      >
        {shared.skip}
      </a>
      <header className="border-b border-border bg-background">
        <div className="content-grid flex h-[66px] items-center justify-between gap-2 sm:gap-4">
          <Link href="/" className="flex min-w-0 items-center gap-2.5 font-semibold text-foreground">
            <span className="hidden size-7 shrink-0 items-center justify-center rounded-lg bg-violet-surface text-primary min-[360px]:flex">
              <Sparkles className="size-3.5" aria-hidden="true" />
            </span>
            <span className="min-w-0 text-sm leading-tight sm:truncate sm:text-base">AI Text Enhancer</span>
          </Link>
          <div className="flex h-full shrink-0 items-center gap-2 sm:gap-5">
            <nav aria-label={shared.navigation} className="flex h-full items-center gap-3 sm:gap-7">
              {navItems.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-full items-center border-b-2 px-0.5 text-sm transition-colors hover:text-foreground sm:text-base ${active ? "border-primary text-foreground" : "border-transparent text-muted-foreground"}`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`${shared.interfaceLanguage}: ${localeNames[locale]}`}
                  className="flex min-h-9 items-center gap-2 rounded-lg border border-border-strong px-2.5 text-sm text-foreground hover:bg-surface-hover focus-visible:outline-2 focus-visible:outline-primary"
                >
                  <Globe className="size-4 shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">{localeNames[locale]}</span>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuRadioGroup value={locale} onValueChange={(value) => { if (isLocale(value)) setLocale(value); }}>
                  {Object.entries(localeNames).map(([value, label]) => (
                    <DropdownMenuRadioItem key={value} value={value} lang={value}>
                      {label}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
    </>
  );
}
