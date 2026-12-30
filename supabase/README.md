# Migrações Supabase — InvestidorSolitario (Módulo 02)

## Como aplicar no Supabase (SQL Editor)

1. No painel do Supabase, crie/abra o projeto **InvestidorSolitario** (plano Free).
2. Em **Authentication → Providers → Email**, mantenha **Email: ON** e **Confirm email: ON**.
3. Abra o **SQL Editor** e execute os arquivos abaixo **nesta ordem**:
   1. `migrations/001_tables.sql`
   2. `migrations/002_constraints_indexes.sql`
   3. `migrations/003_rls_and_triggers.sql`
   4. `migrations/004_rpcs_and_views.sql`
4. Configure `.env.local` na raiz do projeto (nunca commitar):
   ```env
   VITE_SUPABASE_URL=https://<seu-projeto>.supabase.co
   VITE_SUPABASE_ANON_KEY=<sua-anon-key>
   ```
5. `service_role` **nunca** deve ir no `.env.local` nem no frontend — apenas em secrets das Edge Functions.

## Gerando tipos diretamente do projeto (opcional)

Caso queira regerar `src/data/db.types.ts` diretamente do seu projeto Supabase:

```bash
npx supabase gen types typescript --project-id <seu-project-id> > src/data/db.types.ts
```
