#!/usr/bin/env bash
# Verifica qual troca de chave um servidor SSH negocia com este cliente.
# Uso: kit/checa-ssh.sh host[:porta] [host2 ...] [--saida arq.json]
#
# Para no aperto de mão: não autentica, não grava known_hosts, não roda nada no servidor.
# Limite honesto: o resultado depende do SEU cliente. OpenSSH 9.0–9.8 só oferece
# sntrup761x25519; um servidor que só tenha mlkem768x25519 vai aparecer como clássico.
set -uo pipefail

saida=""; alvos=()
while [ $# -gt 0 ]; do
  case "$1" in --saida) saida="$2"; shift 2;; *) alvos+=("$1"); shift;; esac
done
[ ${#alvos[@]} -eq 0 ] && { echo "uso: $0 host[:porta] ... [--saida arq.json]" >&2; exit 2; }

# PQC_SSH_SEM_CONFIG=1 (a auditoria usa): ignora ~/.ssh/config e /etc/ssh/ssh_config, para um
# ProxyJump ou HostName do config não levar a conexão a um host que o escopo não autorizou.
cfg=(); [ "${PQC_SSH_SEM_CONFIG:-}" = 1 ] && cfg=(-F none)
cliente_kex=$(ssh -Q kex 2>/dev/null | tr '\n' ',')
itens=()
for alvo in "${alvos[@]}"; do
  host="${alvo%%:*}"; porta=22; [[ "$alvo" == *:* ]] && porta="${alvo##*:}"
  log=$(timeout 15 ssh "${cfg[@]}" -vv -p "$porta" -o BatchMode=yes -o ConnectTimeout=8 \
        -o StrictHostKeyChecking=no -o UserKnownHostsFile=/dev/null -o GlobalKnownHostsFile=/dev/null \
        -o PreferredAuthentications=none "$host" true 2>&1 | tr -d '\r\"')
  kex=$(printf '%s\n' "$log" | sed -n 's/.*kex: algorithm: \([^ ]*\).*/\1/p' | head -1)
  hostkey=$(printf '%s\n' "$log" | sed -n 's/.*kex: host key algorithm: \([^ ]*\).*/\1/p' | head -1)
  if [ -z "$kex" ]; then
    estado=nao-testado; prio=info; motivo="sem aperto de mão: $(printf '%s\n' "$log" | grep -m1 -iE 'refused|timed out|resolve|unreachable|closed' | sed 's/"/'"'"'/g')"
  elif [[ "$kex" =~ mlkem|sntrup ]]; then
    estado=pq-hibrido; prio=info; motivo="troca de chave híbrida pós-quântica"
  else
    estado=vulneravel; prio=alta; motivo="troca de chave clássica (colher agora, decifrar depois)"
    [[ "$cliente_kex" != *mlkem768x25519* ]] && motivo="$motivo; obs.: seu cliente não tem mlkem768x25519, o servidor pode ter"
  fi
  printf '%-12s %-32s %s  · host key %s\n' "$estado" "$host:$porta" "${kex:-?}" "${hostkey:-?}" >&2
  itens+=("{\"tipo\":\"ssh\",\"local\":\"$host:$porta\",\"algoritmo\":\"${kex:-?}\",\"uso\":\"troca-de-chave\",\"estado\":\"$estado\",\"prioridade\":\"$prio\",\"motivo\":\"$motivo\",\"detalhe\":\"host key ${hostkey:-?}\"}")
done

json="{\"kit\":\"pos-quantico\",\"tipo\":\"ssh\",\"gerado_em\":\"$(date -u +%FT%TZ)\",\"itens\":[$(IFS=,; echo "${itens[*]}")]}"
if [ -n "$saida" ]; then printf '%s\n' "$json" > "$saida"; else printf '%s\n' "$json"; fi
