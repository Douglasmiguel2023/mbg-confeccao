# MBG — Sistema de troca de mídia

Next.js 15 (App Router) + Vercel Blob + painel `/admin` para trocar as
mídias do link da MBG sem republicar. O link público continua o mesmo
(`https://mbg-confeccao.vercel.app/`) e atualiza sozinho.

## O que é

- **Página pública** (`app/page.tsx` + `components/MbgPage.tsx`) — construída
  por outro agente a partir de `research.md`; lê o manifest em
  `GET /api/manifest`.
- **Backend + admin (este pacote):**
  - `lib/types.ts` — contrato do manifest (`video`, `carrosselTop[5]`,
    `carrosselBottom[5]`, `leque[7]`).
  - `lib/auth.ts` — login só com senha (`ADMIN_PASSWORD`), sessão em cookie
    `mbg_admin` assinado com HMAC-SHA256.
  - `lib/storage.ts` — upload para Vercel Blob (prefixo `mbg/`) em produção;
    em dev, salva em `data/uploads/` e serve por `GET /api/media/file/<nome>`
    (não em `public/media/`: o `next start` só serve o que existia no boot).
    Fotos são redimensionadas para máx.
    1600 px / JPEG 82 (server-side, igual ao Galvão); vídeos vão como estão.
  - `lib/manifest.ts` — `getManifest()` / `saveManifest()` (Blob em produção,
    `data/manifest.json` em dev).
  - Rotas: `GET /api/manifest` (pública), `POST /api/auth/login`,
    `POST /api/auth/logout`, `GET /api/auth/session`,
    `POST /api/media/upload`, `POST /api/media/delete`.
  - `app/admin/page.tsx` — painel: só senha para entrar; depois, upload do
    vídeo único (loader + arco), 5 slots por carrossel e 7 do leque, com
    trocar/remover por slot e compressão no navegador (canvas, 1600 px /
    JPEG 0.82) antes do envio.

## Rodar localmente

```bash
npm install
cp .env.local.example .env.local   # senha PLACEHOLDER: mbg-admin-dev-only
npm run dev                        # http://localhost:3000/admin
```

Sem `BLOB_READ_WRITE_TOKEN`, os uploads vão para `data/uploads/` (servidos
por `/api/media/file/...`, sem precisar reiniciar o servidor) e o
manifest fica em `data/manifest.json` (já semeado com a mídia atual).

## Publicar na Vercel (passos para o Douglas)

1. **Copiar este código para o repo EXISTENTE `mbg-confeccao`** — não criar
   repo nem projeto novo. O site estático atual continua lá como rollback
   (commit `d8b2368`).
2. **Criar um Vercel Blob store** e vinculá-lo ao projeto `mbg-confeccao`
   na Vercel.
3. **Definir as variáveis de ambiente** no projeto `mbg-confeccao`:
   - `ADMIN_PASSWORD` — a senha do painel (só ele sabe; nunca vai para o código).
   - `MBG_SESSION_SECRET` — um valor aleatório qualquer, diferente da senha.
   - `BLOB_READ_WRITE_TOKEN` — é adicionado automaticamente quando o Blob
     store é vinculado (passo 2); não precisa copiar manualmente.
4. **Deploy** (a Vercel faz sozinha ao receber o push).
5. **Abrir `/admin` uma vez, entrar com a senha e re-enviar a mídia semeada**
   (o vídeo e as 17 fotos) para o Blob guardar tudo. Até lá, a página
   pública continua funcionando a partir da mídia semeada
   (`public/media/seed/...`).

## Rollback

O site estático anterior é o commit `d8b2368` no mesmo repo
(`mbg-confeccao`). Para voltar a ele, basta reverter o repo para esse
commit — o endereço do link não muda.

## Limites

- Vídeo: 1 arquivo, máx. 20 MB (serve para o carregamento E para o arco).
- Fotos: máx. 10 MB cada; carrosséis 5 + 5; leque 7.
- O vídeo só pode ser substituído, nunca apagado.
