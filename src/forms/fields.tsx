import { useTranslation } from "react-i18next";

export const FIELD_TYPES = [
  "text",
  "long_text",
  "number",
  "date",
  "datetime",
  "select",
  "multi_select",
  "checkbox",
  "file",
] as const;

/** What the server accepts as a file (core-api config/files.php), in groups a person can tick. */
export const FILE_GROUPS = {
  pdf: ["pdf"],
  pictures: ["png", "jpg", "jpeg", "webp", "gif"],
  documents: ["doc", "docx", "odt", "txt"],
  sheets: ["xls", "xlsx", "ods", "csv"],
};
export const MAX_MB = 20;

export interface FormField {
  key: string;
  label: string;
  type: (typeof FIELD_TYPES)[number];
  required?: boolean;
  options?: string[];
  file_types?: string[];
  max_files?: number;
  max_kb?: number;
}

export interface FormDefinition {
  id: string;
  title: string;
  entity: "company" | "branch" | "department" | null;
  is_active: boolean;
  fields: FormField[];
}

/** What has been typed or chosen, before it is put in the server's shapes. */
export type Value = string | boolean | string[] | File[];

export function FieldInput({
  field,
  value,
  onChange,
  error,
  disabled,
}: {
  field: FormField;
  value: Value | undefined;
  onChange: (value: Value) => void;
  error?: string;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const id = `field-${field.key}`;
  const common = {
    id,
    disabled,
    required: field.required,
    "aria-invalid": !!error,
    "aria-describedby": error ? `${id}-error` : undefined,
  };
  const problem = error && (
    <p id={`${id}-error`} className="font-semibold text-danger">
      {error}
    </p>
  );
  const label = (
    <>
      {field.label}
      {field.required && <span aria-hidden> *</span>}
    </>
  );
  const text = typeof value === "string" ? value : "";

  if (field.type === "multi_select") {
    const chosen = (value ?? []) as string[];
    return (
      <fieldset
        id={id}
        tabIndex={-1}
        className="flex flex-col gap-1.5"
        disabled={disabled}
        aria-describedby={error ? `${id}-error` : undefined}
      >
        <legend className="mb-1.5 font-semibold">{label}</legend>
        {field.options?.map((option) => (
          <label key={option} className="flex min-h-6 items-center gap-2">
            <input
              type="checkbox"
              className="size-5 accent-primary"
              checked={chosen.includes(option)}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...chosen, option]
                    : chosen.filter((one) => one !== option),
                )
              }
            />
            {option}
          </label>
        ))}
        {problem}
      </fieldset>
    );
  }

  if (field.type === "checkbox") {
    return (
      <div className="flex flex-col gap-1.5">
        <label className="flex min-h-6 items-center gap-2 font-semibold">
          <input
            {...common}
            type="checkbox"
            className="size-5 accent-primary"
            checked={value === true}
            onChange={(event) => onChange(event.target.checked)}
          />
          {label}
        </label>
        {problem}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-semibold">
        {label}
      </label>
      {field.type === "long_text" ? (
        <textarea
          {...common}
          className="field py-2"
          rows={4}
          maxLength={10000}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      ) : field.type === "select" ? (
        <select
          {...common}
          className="field"
          value={text}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{t("forms.choose")}</option>
          {field.options?.map((option) => (
            <option key={option}>{option}</option>
          ))}
        </select>
      ) : field.type === "file" ? (
        <>
          <input
            {...common}
            type="file"
            className="field py-2"
            multiple={(field.max_files ?? 1) > 1}
            accept={field.file_types?.map((type) => `.${type}`).join(",")}
            onChange={(event) => onChange([...(event.target.files ?? [])])}
          />
          <p className="text-muted">
            {t("forms.fileRule", {
              count: field.max_files ?? 1,
              size: Math.round((field.max_kb ?? MAX_MB * 1024) / 1024),
            })}
          </p>
        </>
      ) : (
        <input
          {...common}
          className="field"
          type={
            field.type === "number"
              ? "number"
              : field.type === "date"
                ? "date"
                : field.type === "datetime"
                  ? "datetime-local"
                  : "text"
          }
          step={field.type === "number" ? "any" : undefined}
          maxLength={1000}
          value={text}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {problem}
    </div>
  );
}
