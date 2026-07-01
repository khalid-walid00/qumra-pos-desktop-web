export function printTable(title: string, headers: string[], rows: string[][]) {
  const dir = document.documentElement.dir || "rtl";
  const win = window.open("", "_blank");
  if (!win) return;

  const styles = Array.from(document.styleSheets)
    .map((s) => {
      try {
        return Array.from(s.cssRules ?? [])
          .map((r) => r.cssText)
          .join("\n");
      } catch {
        return "";
      }
    })
    .join("\n");

  const LIGHT_CSS_VARS = `
  --background: 180 11% 96%;
  --foreground: 184 41% 9%;
  --card: 180 13% 99%;
  --card-foreground: 184 41% 9%;
  --popover: 0 0% 100%;
  --popover-foreground: 184 41% 9%;
  --primary: 181 61% 37%;
  --primary-foreground: 0 0% 100%;
  --secondary: 180 12% 92%;
  --secondary-foreground: 184 30% 18%;
  --muted: 180 12% 92%;
  --muted-foreground: 187 7% 39%;
  --accent: 181 50% 95%;
  --accent-foreground: 181 80% 25%;
  --destructive: 7 56% 46%;
  --destructive-foreground: 0 0% 100%;
  --success: 152 56% 32%;
  --success-foreground: 0 0% 100%;
  --warning: 31 79% 43%;
  --warning-foreground: 0 0% 100%;
  --border: 180 11% 85%;
  --input: 180 11% 88%;
  --ring: 181 60% 42%;
`.trim();

  const thead = headers.map((h) => `<th>${h}</th>`).join("");
  const tbody = rows
    .map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`)
    .join("");

  win.document.write(`<!DOCTYPE html>
<html dir="${dir}">
<head><meta charset="utf-8"><title>${title}</title>
<style>${styles}</style>
<style>
  :root { ${LIGHT_CSS_VARS} }
  @page { margin: 0; size: landscape; }
  body { padding: 24px; background: #fff; font-family: 'Segoe UI', sans-serif; }
  h1 { font-size: 18px; margin-bottom: 16px; color: hsl(var(--foreground)); }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th { background: hsl(var(--muted)); color: hsl(var(--muted-foreground)); font-weight: 600; text-align: start; padding: 8px 12px; border-bottom: 1px solid hsl(var(--border)); }
  td { padding: 8px 12px; border-bottom: 1px solid hsl(var(--border)); color: hsl(var(--foreground)); }
  tr:last-child td { border-bottom: none; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
</style>
</head>
<body>
<h1>${title}</h1>
<table><thead><tr>${thead}</tr></thead><tbody>${tbody}</tbody></table>
<script>
window.onload = function () {
  setTimeout(function () { window.print(); window.close(); }, 200);
};
</script>
</body></html>`);
  win.document.close();
}
