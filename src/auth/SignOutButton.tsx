import { useTranslation } from "react-i18next";
import { Problem, useSubmit } from "./forms";
import { signOut } from "./session";

export function SignOutButton({ className }: { className: string }) {
  const { t } = useTranslation();
  const form = useSubmit(signOut);
  return (
    <form className="flex flex-col gap-2" onSubmit={form.onSubmit}>
      <Problem error={form.error} />
      <button className={className} disabled={form.busy}>
        {t("account.signOut")}
      </button>
    </form>
  );
}
