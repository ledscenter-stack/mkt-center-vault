-- A trava "a organização precisa de pelo menos um mestre ativo" vale enquanto a organização
-- existe. Na exclusão da organização inteira (on delete cascade) os membros saem junto.
-- Excluir o último mestre de uma organização que continua existindo segue bloqueado.

-- SECURITY DEFINER: a contagem enxerga todos os membros, independentemente do RLS de quem altera.
create or replace function private.enforce_master_rules()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  active_masters int;
begin
  -- Exclusão da organização inteira (cascata): a trava do "último mestre" não se aplica.
  if tg_op = 'DELETE' and not exists (select 1 from public.organizations where id = old.organization_id) then
    return old;
  end if;

  perform 1 from public.organizations where id = coalesce(new.organization_id, old.organization_id) for update;

  if tg_op in ('INSERT', 'UPDATE') and new.role = 'master' and new.status = 'active' then
    select count(*) into active_masters
      from public.organization_members
     where organization_id = new.organization_id
       and role = 'master' and status = 'active'
       and id <> new.id;
    if active_masters >= 3 then
      raise exception 'Limite de 3 administradores mestres atingido'
        using errcode = 'P0001', hint = 'master_limit';
    end if;
  end if;

  if tg_op in ('UPDATE', 'DELETE') and old.role = 'master' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'master' or new.status <> 'active') then
    select count(*) into active_masters
      from public.organization_members
     where organization_id = old.organization_id
       and role = 'master' and status = 'active'
       and id <> old.id;
    if active_masters = 0 then
      raise exception 'A organização precisa de pelo menos um administrador mestre ativo'
        using errcode = 'P0001', hint = 'last_master';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
