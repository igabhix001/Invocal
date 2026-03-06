import { useBranding } from "@/hooks/useBranding";
import { ExternalLink } from "lucide-react";

interface BrandedFooterProps {
  collapsed?: boolean;
  className?: string;
}

/** Compact branded footer with terms, privacy, support, and docs links */
export function BrandedFooter({ collapsed, className = "" }: BrandedFooterProps) {
  const { termsUrl, privacyUrl, docsUrl, supportEmail } = useBranding();

  const hasLinks = termsUrl || privacyUrl || docsUrl || supportEmail;
  if (!hasLinks || collapsed) return null;

  return (
    <div className={`flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground px-2 ${className}`}>
      {termsUrl && (
        <a href={termsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-0.5">
          Terms <ExternalLink className="h-2.5 w-2.5" />
        </a>
      )}
      {privacyUrl && (
        <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-0.5">
          Privacy <ExternalLink className="h-2.5 w-2.5" />
        </a>
      )}
      {docsUrl && (
        <a href={docsUrl} target="_blank" rel="noopener noreferrer" className="hover:text-foreground inline-flex items-center gap-0.5">
          Help <ExternalLink className="h-2.5 w-2.5" />
        </a>
      )}
      {supportEmail && (
        <a href={`mailto:${supportEmail}`} className="hover:text-foreground">
          Support
        </a>
      )}
    </div>
  );
}
