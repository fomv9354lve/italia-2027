-- Huella del esquema (funciones, columnas, restricciones, disparadores, políticas, permisos) de public y private, una línea por objeto.
select 'fn '||n.nspname||'.'||p.proname||'('||pg_get_function_identity_arguments(p.oid)||') '||md5(pg_get_functiondef(p.oid))||' acl='||coalesce(p.proacl::text,'-')
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','private') and p.prokind='f'
union all select 'col '||table_schema||'.'||table_name||'.'||column_name||' '||data_type||' '||is_nullable||' '||coalesce(column_default,'') from information_schema.columns where table_schema in ('public','private')
union all select 'con '||conrelid::regclass||' '||conname||' '||pg_get_constraintdef(oid) from pg_constraint where connamespace in ('public'::regnamespace,'private'::regnamespace)
union all select 'trg '||tgrelid::regclass||' '||tgname||' '||md5(pg_get_triggerdef(oid)) from pg_trigger where not tgisinternal and tgrelid in (select oid from pg_class where relnamespace in ('public'::regnamespace,'private'::regnamespace,'auth'::regnamespace))
union all select 'pol '||schemaname||'.'||tablename||' '||policyname||' '||md5(coalesce(qual,'')||coalesce(with_check,'')||cmd||array_to_string(roles,',')) from pg_policies where schemaname in ('public','private')
union all select 'tpriv '||table_schema||'.'||table_name||' '||grantee||' '||privilege_type from information_schema.table_privileges where table_schema in ('public','private') and grantee in ('anon','authenticated','service_role','public')
union all select 'cpriv '||table_schema||'.'||table_name||'.'||column_name||' '||grantee||' '||privilege_type from information_schema.column_privileges where table_schema in ('public','private') and grantee in ('anon','authenticated')
order by 1;
