CREATE OR REPLACE FUNCTION public.can_remove_employees(_actor uuid, _org uuid)
 RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO 'public'
AS $function$
  SELECT _actor IS NOT NULL AND _org IS NOT NULL AND public.actor_manages_org(_actor,_org) AND (
    public.has_role(_actor,'admin'::public.app_role)
    OR EXISTS(SELECT 1 FROM public.user_workspace_access a WHERE a.user_id=_actor AND a.access_title='paymaster'
      AND (a.org_id=_org OR (a.org_id IN (SELECT p.org_id FROM public.profiles p WHERE p.user_id=_actor AND p.deleted_at IS NULL)
        AND NOT EXISTS(SELECT 1 FROM public.user_workspace_access b WHERE b.user_id=_actor AND b.org_id=_org))))
    OR EXISTS(SELECT 1 FROM public.platform_administrators WHERE user_id=_actor)
    OR EXISTS(SELECT 1 FROM public.company_super_administrators WHERE user_id=_actor AND org_id=_org))
$function$;