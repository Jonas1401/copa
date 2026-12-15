# Status e perfil

- O topo usa o banner padrão. Banners privados antigos não são exibidos como status nem como perfil; nenhum cadastro ou sessão é apagado.
- A primeira utilização das rotas cria tabelas próprias vazias. A migração `supabase/migrations/20261215_status_perfil.sql` também pode ser aplicada previamente pelo administrador.
- Todas as rotas exigem a sessão do motorista. Tabelas com RLS habilitada, sem políticas públicas; o servidor usa sua conexão PostgreSQL existente.
- Fotos JPG/PNG/WebP são decodificadas e convertidas em WebP (sem metadados). Perfil: 384×384. Status: até 1600 px.
- Vídeos MP4/WebM: até 3 MB, reprodução depende do codec suportado pelo navegador. Não há transcodificação. Limite por arquivo inclui fotos; até 10 status ativos por motorista.
- Status duram 24 horas. Listagem e mídia deixam de disponibilizar imediatamente após a validade; os bytes vencidos são removidos na publicação seguinte. Não há tarefa agendada de limpeza.
- Somente o dono pode apagar o próprio status. Publicação exige confirmação explícita tanto na interface quanto na API.
- Feed atualizado a cada 30 segundos enquanto a tela está montada. Arraste os cartões horizontalmente; no visualizador use o gesto lateral, setas da interface ou do teclado. Escape fecha.

## Validação

`npm run typecheck`

`npx tsx --test tests/social.test.ts tests/layout-largura.test.ts tests/menu-conta.test.ts tests/copaflix.test.ts`

Os testes de contrato verificam código/schema; não substituem um teste de integração com PostgreSQL e dois usuários em navegadores distintos. Validar publicação/cancelamento, foto de perfil, exclusão pelo dono, rejeição de exclusão por terceiros e expiração em ambiente conectado antes de publicar em produção.
