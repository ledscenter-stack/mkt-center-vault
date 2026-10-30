-- A auditoria continua somente-inserção, com UMA exceção: quando um usuário ou uma
-- organização é excluído, as chaves estrangeiras (on delete set null) precisam limpar
-- actor_id / organization_id. Sem isso, nenhum usuário com histórico poderia ser excluído.
-- Qualquer outra alteração (texto, data, metadados, troca de autor) segue bloqueada.

create or replace function private.audit_logs_immutable()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.id = old.id
     and new.action = old.action
     and new.entity_type is not distinct from old.entity_type
     and new.entity_id is not distinct from old.entity_id
     and new.ip is not distinct from old.ip
     and new.user_agent is not distinct from old.user_agent
     and new.metadata = old.metadata
     and new.created_at = old.created_at
     and (new.actor_id is not distinct from old.actor_id or new.actor_id is null)
     and (new.organization_id is not distinct from old.organization_id or new.organization_id is null)
  then
    return new;
  end if;
  raise exception 'audit_logs é somente-inserção';
end;
$$;
