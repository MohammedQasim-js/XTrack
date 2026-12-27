import {
  Ban,
  Bot,
  Cloud,
  Coffee,
  Dumbbell,
  File,
  FileText,
  Headphones,
  Image as ImageIcon,
  Keyboard,
  Lamp,
  Laptop,
  Music,
  Newspaper,
  PenTool,
  ReceiptText,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Watch,
  type LucideIcon,
} from "lucide-react";

import type {
  DemoAsset,
  ProductIconKey,
  SubscriptionIconKey,
} from "@/lib/demo/data";

export const productIcons: Record<ProductIconKey, LucideIcon> = {
  headphones: Headphones,
  coffee: Coffee,
  watch: Watch,
  robot: Bot,
  grinder: Settings2,
  stand: Laptop,
  lamp: Lamp,
  keyboard: Keyboard,
};

export const subscriptionIcons: Record<SubscriptionIconKey, LucideIcon> = {
  cloud: Cloud,
  music: Music,
  image: ImageIcon,
  dumbbell: Dumbbell,
  pen: PenTool,
  newspaper: Newspaper,
};

export const documentTypeIcons: Record<string, LucideIcon> = {
  "purchase-receipt": ReceiptText,
  receipt: ReceiptText,
  warranty: ShieldCheck,
  "warranty-card": ShieldCheck,
  "warranty-policy": ShieldCheck,
  "renewal-notice": RefreshCw,
  "subscription-renewal-notice": RefreshCw,
  invoice: FileText,
  "cancellation-notice": Ban,
  other: File,
};

export function AssetIcon({
  asset,
  className,
}: {
  asset: DemoAsset;
  className?: string;
}) {
  if (asset.kind === "product") {
    const Icon = productIcons[asset.icon];
    return <Icon aria-hidden="true" className={className} />;
  }
  const Icon = subscriptionIcons[asset.icon];
  return <Icon aria-hidden="true" className={className} />;
}
