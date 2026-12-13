import type { ReactNode } from "react";

type SettingsColumnsProps = {
  appearance: ReactNode;
  preferences: ReactNode;
  privacy: ReactNode;
  sync: ReactNode;
  backup: ReactNode;
  about: ReactNode;
  install: ReactNode;
  session: ReactNode;
};

export function SettingsColumns({
  appearance,
  preferences,
  privacy,
  sync,
  backup,
  about,
  install,
  session,
}: SettingsColumnsProps) {
  return (
    <div className="grid grid-cols-1 gap-8 max-lg:[reading-flow:grid-rows] lg:grid-cols-2 lg:items-start lg:gap-y-6">
      {/* On narrow screens the stacks dissolve into a single grid. Reserve the
          original privacy and about rows; the other sections flow around them. */}
      <div className="contents lg:grid lg:grid-cols-1 lg:gap-6">
        {appearance}
        <div className="row-start-3 lg:contents">{privacy}</div>
        <div className="row-start-6 lg:contents">{about}</div>
      </div>
      <div className="contents lg:grid lg:grid-cols-1 lg:gap-6">
        {preferences}
        {sync}
        {backup}
        {install}
      </div>
      {session}
    </div>
  );
}
