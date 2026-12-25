import { GlassLayer } from "../src/components/liquid-glass/glass-layer";
import { GlassButton } from "../src/components/liquid-glass/glass-button";
import { GlassTabs } from "../src/components/liquid-glass/glass-tabs";
import { GlassTabBar } from "../src/components/liquid-glass/glass-tab-bar";
import { Switch } from "../src/components/liquid-glass/controls/Switch";

export function GlassSearch() {
  return <GlassLayer surface="hybrid" swell={false} />;
}

export function PanelGlass({ primary = false }: { primary?: boolean }) {
  return (
    <GlassLayer
      surface="liquid"
      backdrop="dialog"
      blur={10}
      tint={primary ? 0.92 : 0.32}
      optics={{
        tintColor: primary ? "#ffce43" : "#99999e",
        rim: 0.18,
        borderAlpha: 0,
        outlineAlpha: 0,
        shadow: 0,
      }}
    />
  );
}

export { GlassButton, GlassTabs, GlassTabBar, Switch };
