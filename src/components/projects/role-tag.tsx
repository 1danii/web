import { useEffect, useState } from "react";
import { ProjectTag } from "./project-tag";

/**
 * The selected project's role. Fades in and out when a project has none, on CSS transitions so a
 * quick change reverses from where it is; keeps the last role while leaving.
 */
export function RoleTag({ role }: { role?: string }) {
  const [shown, setShown] = useState(role);
  if (role && role !== shown) setShown(role);
  const leaving = !role && shown !== undefined;

  useEffect(() => {
    if (!leaving) return;
    // As long as the exit transition below.
    const timer = setTimeout(() => setShown(undefined), 150);
    return () => clearTimeout(timer);
  }, [leaving]);

  if (!shown) return null;
  return (
    <span
      className={`ease-out-quint block transition-opacity ${leaving ? "opacity-0 duration-150" : "duration-200 starting:opacity-0"}`}
    >
      <ProjectTag
        title={shown}
        label="Role"
        className="bg-gray-3 text-foreground"
      />
    </span>
  );
}
