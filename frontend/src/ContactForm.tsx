import { useEffect, useRef, useState, type FormEvent } from "react";
import { sendContact, type ContactField, type ContactInput } from "./api";

const EMPTY: ContactInput = { name: "", email: "", message: "", website: "" };
const ORDER: ContactField[] = ["name", "email", "message"];
const MESSAGE_MAX = 4000;

const HELP: Record<ContactField, string> = {
  name: "Enter your name, up to 100 characters.",
  email: "Enter a full email address, like name@example.com.",
  message: "Write between 10 and 4,000 characters.",
};

type Errors = Partial<Record<ContactField, string>>;

function check(v: ContactInput): ContactField[] {
  const name = v.name.trim();
  const message = v.message.trim();
  return ORDER.filter((field) => {
    if (field === "name") return name.length < 1 || name.length > 100;
    if (field === "email") return !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email.trim());
    return message.length < 10 || message.length > MESSAGE_MAX;
  });
}

function limitText(seconds: number | null): string {
  const kept = "What you wrote is still here.";
  if (seconds === null) return `Too many messages have come from your connection. Try again in an hour. ${kept}`;
  const minutes = Math.ceil(seconds / 60);
  return `Too many messages have come from your connection. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}. ${kept}`;
}

export function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [phase, setPhase] = useState<"editing" | "sending" | "sent">("editing");
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (phase === "sent") done.current?.focus();
  }, [phase]);

  const update = (field: keyof ContactInput, value: string) => {
    setValues((v) => ({ ...v, [field]: value }));
    if (field !== "website" && errors[field]) setErrors((e) => ({ ...e, [field]: undefined }));
  };

  const showInvalid = (fields: ContactField[]) => {
    setErrors(Object.fromEntries(fields.map((f) => [f, HELP[f]])));
    form.current?.querySelector<HTMLElement>(`[name="${fields[0]}"]`)?.focus();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (phase === "sending") return;
    setProblem(null);
    const invalid = check(values);
    if (invalid.length) {
      showInvalid(invalid);
      return;
    }
    setErrors({});
    setPhase("sending");
    const result = await sendContact({
      name: values.name.trim(),
      email: values.email.trim(),
      message: values.message.trim(),
      website: values.website,
    });
    if (result.kind === "sent") {
      setValues(EMPTY);
      setPhase("sent");
      return;
    }
    setPhase("editing");
    if (result.kind === "invalid") showInvalid(ORDER.filter((f) => result.fields.includes(f)));
    else if (result.kind === "limited") setProblem(limitText(result.retryAfterSeconds));
    else if (result.kind === "too-large") setProblem("Your message is too large to send. Shorten it and try again.");
    else setProblem("Your message wasn’t sent because the server didn’t accept it. What you wrote is still here, so you can try again.");
  };

  if (phase === "sent") {
    return (
      <div className="sent">
        <h3 ref={done} tabIndex={-1}>Your message is sent</h3>
        <p>Thank you for writing. I’ll reply to the address you gave.</p>
        <button type="button" className="button button--quiet" onClick={() => setPhase("editing")}>Write another</button>
      </div>
    );
  }

  const describe = (field: ContactField) => (errors[field] ? `${field}-error` : undefined);
  const error = (field: ContactField) =>
    errors[field] && <p className="field__error" id={`${field}-error`}>{errors[field]}</p>;

  return (
    <form ref={form} className="contact" onSubmit={submit} noValidate>
      <div className="contact__lead">
        <h3>Or leave a message here</h3>
        <p>I only need your email address so I can reply.</p>
      </div>
      <div className="field">
        <label htmlFor="c-name">Your name</label>
        <input id="c-name" name="name" autoComplete="name" required value={values.name}
          aria-invalid={Boolean(errors.name)} aria-describedby={describe("name")} onChange={(e) => update("name", e.target.value)} />
        {error("name")}
      </div>
      <div className="field">
        <label htmlFor="c-email">Your email address</label>
        <input id="c-email" name="email" type="email" autoComplete="email" required value={values.email}
          aria-invalid={Boolean(errors.email)} aria-describedby={describe("email")} onChange={(e) => update("email", e.target.value)} />
        {error("email")}
      </div>
      <div className="field field--wide">
        <label htmlFor="c-message">Message</label>
        <textarea id="c-message" name="message" rows={7} required value={values.message}
          aria-invalid={Boolean(errors.message)} aria-describedby={describe("message")} onChange={(e) => update("message", e.target.value)} />
        {error("message")}
        {values.message.length > MESSAGE_MAX - 400 && (
          <p className="field__count">{values.message.length.toLocaleString("en")} of 4,000 characters</p>
        )}
      </div>
      <div className="trap" aria-hidden="true">
        <label htmlFor="c-website">Leave this field empty</label>
        <input id="c-website" name="website" tabIndex={-1} autoComplete="off" value={values.website} onChange={(e) => update("website", e.target.value)} />
      </div>
      <div className="contact__send">
        <button type="submit" className="button" aria-disabled={phase === "sending"}>
          {phase === "sending" ? "Sending" : "Send message"}
        </button>
        <p role="alert" className="contact__problem">{problem}</p>
      </div>
    </form>
  );
}
