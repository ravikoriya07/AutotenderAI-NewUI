import {
  Building2,
  Box,
  Globe,
  Mail,
  MapPin,
  Pencil,
  Phone,
  UserRound,
} from "lucide-react";
import type { TenderRecord } from "./TenderIntake";
import { SupplierContact } from "./SupplierContact";

export function SupplierCard({
  row,
  onEdit,
  lookup = false,
}: {
  row: TenderRecord;
  onEdit?: () => void;
  lookup?: boolean;
}) {
  const contact = row.contact?.trim() || "";
  const email = row.email || contact.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  const phone = row.phone || contact.match(/\+?[\d(][\d\s()-]{7,}\d/)?.[0];
  const website =
    row.website || contact.match(/(?:https?:\/\/|www\.)[^\s,;]+/i)?.[0];
  const person = [email, phone, website]
    .reduce<string>(
      (rest, value) => (value ? rest.replace(value, "") : rest),
      contact,
    )
    .replace(/^[\s,;|/-]+|[\s,;|/-]+$/g, "");
  let url: string | undefined;
  if (website) {
    try {
      const target = new URL(
        /^https?:\/\//i.test(website) ? website : "https://" + website,
      );
      if (
        target.hostname.includes(".") &&
        !/\s/.test(website) &&
        !target.username &&
        !target.password
      )
        url = target.href;
    } catch {
      /* Keep an incomplete website as text. */
    }
  }
  const contacts = [
    {
      label: "Phone",
      icon: Phone,
      value: phone,
      href: phone
        ? "tel:" + phone.replace(/\(0\)/g, "").replace(/[^+\d]/g, "")
        : undefined,
    },
    {
      label: "Email",
      icon: Mail,
      value: email,
      href: email ? "mailto:" + email : undefined,
    },
    {
      label: "Website",
      icon: Globe,
      value: website?.replace(/^https?:\/\//i, "").replace(/\/$/, ""),
      href: url,
    },
    { label: "Address", icon: MapPin, value: row.address },
    { label: "Contact", icon: UserRound, value: person },
  ].filter((item) => item.value);
  return (
    <article className="supplier-card">
      <header>
        <span className="supplier-mark" aria-hidden="true">
          <Building2 size={19} />
        </span>
        <h3>{row.name}</h3>
        {onEdit && (
          <button
            type="button"
            className="supplier-edit"
            aria-label={"Edit " + row.name}
            title="Edit supplier"
            onClick={onEdit}
          >
            <Pencil size={14} />
          </button>
        )}
      </header>
      {row.detail && (
        <div className="supplier-product">
          <Box size={15} aria-hidden="true" />
          <div>
            <span>Product / specification</span>
            <p>{row.detail}</p>
          </div>
        </div>
      )}
      {contacts.length > 0 && (
        <dl>
          {contacts.map(({ label, icon: Icon, value, href }) => (
            <div key={label}>
              <dt>
                <Icon size={13} aria-hidden="true" />
                {label}
              </dt>
              <dd>
                {href ? (
                  <a
                    href={href}
                    target={label === "Website" ? "_blank" : undefined}
                    rel={label === "Website" ? "noreferrer" : undefined}
                  >
                    {value}
                  </a>
                ) : (
                  value
                )}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {!contacts.length && lookup && (
        <details className="supplier-lookup">
          <summary>Find contact</summary>
          <SupplierContact name={row.name} trade={row.detail} />
        </details>
      )}
    </article>
  );
}
