#!/usr/bin/env bash
# Sobe o Sistema Clínica num servidor local.
# No Codespaces: rode "bash iniciar.sh" e clique em "Abrir no navegador"
# quando aparecer o aviso da porta (ou veja a aba PORTAS).

PORTA="${1:-8080}"
cd "$(dirname "$0")"

echo "Sistema Clínica rodando na porta $PORTA"
if [ -n "$CODESPACE_NAME" ]; then
  echo "Abra: https://${CODESPACE_NAME}-${PORTA}.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
else
  echo "Abra: http://localhost:$PORTA"
fi
echo "Para parar, aperte Ctrl+C."

if command -v python3 >/dev/null 2>&1; then
  python3 -m http.server "$PORTA"
elif command -v npx >/dev/null 2>&1; then
  npx --yes http-server -p "$PORTA" -c-1 .
else
  echo "Erro: instale o Python 3 ou o Node.js para rodar o servidor." >&2
  exit 1
fi
