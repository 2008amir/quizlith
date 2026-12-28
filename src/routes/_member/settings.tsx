import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { changePassword } from "@/lib/member-auth.functions";
import { PasswordInput } from "@/components/password-input";
import { MemberIntro, useMember } from "@/components/member-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { savePreferences } from "@/lib/member.functions";
import { TYPING_SPEEDS } from '@/lib/typing-speed';
import { pageHead, passwordsMatch } from "@/lib/membership";
export const Route = createFileRoute("/_member/settings")({
  head: () =>
    pageHead("Settings", "Manage your name, password, theme and essay typing preference.", true),
  component: Settings,
});
function Settings() {
  const member = useMember();
  const [name, setName] = useState(member.profile.display_name);
  const [theme, setTheme] = useState(
    member.profile.theme === "light"
      ? "light"
      : member.profile.theme === "glass"
        ? "glass"
        : member.profile.theme === "dark"
          ? "dark"
          : "light",
  );
  const [provider, setProvider] = useState(member.profile.ai_provider);
  const [typing, setTyping] = useState(member.profile.human_typing);
  const [typingSpeed, setTypingSpeed] = useState(member.profile.typing_speed);
  const [cursorMoving, setCursorMoving] = useState(member.profile.cursor_moving);
  const [answerBox, setAnswerBox] = useState(member.profile.answer_box);
  const [errorNotify, setErrorNotify] = useState(member.profile.error_notify);
  const [old, setOld] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const updatePassword = useServerFn(changePassword);
  useEffect(() => {
    setTheme(member.profile.theme);
    setProvider(member.profile.ai_provider);
  }, [member.profile.theme, member.profile.ai_provider]);
  useEffect(() => { setName(member.profile.display_name); }, [member.profile.display_name]);
  useEffect(() => { setTyping(member.profile.human_typing); }, [member.profile.human_typing]);
  useEffect(() => { setTypingSpeed(member.profile.typing_speed); }, [member.profile.typing_speed]);
  useEffect(() => { setCursorMoving(member.profile.cursor_moving); }, [member.profile.cursor_moving]);
  useEffect(() => { setAnswerBox(member.profile.answer_box); }, [member.profile.answer_box]);
  useEffect(() => { setErrorNotify(member.profile.error_notify); }, [member.profile.error_notify]);
  const client = useQueryClient();
  const save = useServerFn(savePreferences);
  const preferences = useMutation({
    mutationFn: save,
    onSuccess: async (_result, variables) => {
      window.dispatchEvent(
        new CustomEvent("cbs-preferences-saved", {
          detail: { theme: variables.data.theme, aiProvider: variables.data.aiProvider, humanTyping: variables.data.humanTyping, typingSpeed: variables.data.typingSpeed, cursorMoving: variables.data.cursorMoving, answerBox: variables.data.answerBox, errorNotify: variables.data.errorNotify },
        }),
      );
      await client.invalidateQueries({ queryKey: ["member"] });
    },
  });
  const change = useMutation({
    mutationFn: async () => {
      if (!passwordsMatch(password, confirm)) throw new Error("Passwords do not match.");
      await updatePassword({ data: { password, old } });
      setOld("");
      setPassword("");
      setConfirm("");
      return true;
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    preferences.mutate({
      data: {
        displayName: name,
        theme: theme as "dark" | "light" | "glass",
        humanTyping: typing,
        cursorMoving,
        answerBox,
        errorNotify,
        typingSpeed,
        aiProvider: provider as import("@/lib/quiz").Provider,
      },
    });
  }
  return (
    <>
      <MemberIntro
        eyebrow="MAKE THIS SPACE YOURS"
        title="Settings."
        description="A few small preferences to make your study flow feel right."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={submit} className="space-y-6 rounded-2xl border border-border bg-card p-6">
          <h2 className="font-display text-xl font-semibold">Your profile & preferences</h2>
          <div className="space-y-2">
            <Label htmlFor="settings-name">Display name</Label>
            <Input
              id="settings-name"
              required
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-theme">Theme</Label>
            <Select
              disabled={preferences.isPending}
              value={theme}
              onValueChange={(value) => {
                setTheme(value);
                preferences.mutate({
                  data: {
                    displayName: member.profile.display_name,
                    theme: value as "light" | "dark" | "glass",
                    humanTyping: typing,
                    cursorMoving,
                    answerBox,
                    errorNotify,
                    typingSpeed,
                    aiProvider: provider as import("@/lib/quiz").Provider,
                  },
                });
              }}
            >
              <SelectTrigger id="settings-theme">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dark">Dark</SelectItem>
                <SelectItem value="light">Light</SelectItem>
                <SelectItem value="glass">Glass</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-provider">AI model</Label>
            <Select
              disabled={preferences.isPending}
              value={provider}
              onValueChange={(value) => {
                setProvider(value);
                preferences.mutate({
                  data: {
                    displayName: member.profile.display_name,
                    theme: theme as "light" | "dark" | "glass",
                    humanTyping: typing,
                    cursorMoving,
                    answerBox,
                    errorNotify,
                    typingSpeed,
                    aiProvider: value as import("@/lib/quiz").Provider,
                  },
                });
              }}
            >
              <SelectTrigger id="settings-provider">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="gemini">Google Gemini</SelectItem>
                <SelectItem value="openai">OpenAI</SelectItem>
                <SelectItem value="openrouter">OpenRouter</SelectItem>
                <SelectItem value="groq">Groq</SelectItem>
                <SelectItem value="multi">Multi-provider</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs leading-6 text-muted-foreground">
              Theme and AI model changes save immediately and sync with the extension. Your
              selection stays saved. If its provider is not configured, Gemini answers instead.
            </p>
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl bg-secondary/50 p-4">
            <div>
              <Label htmlFor="human-typing">Human-like essay typing</Label>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                The Test page and extension reveal essay answers letter by letter at your selected pace. Disable
                to insert instantly. This changes typing, not the accuracy or authorship of the AI
                answer.
              </p>
            </div>
            <Switch id="human-typing" checked={typing} onCheckedChange={setTyping} />
          </div>
          {typing && <div className="space-y-2 rounded-xl border border-border p-4">
            <Label htmlFor="typing-speed">Typing speed</Label>
            <Select value={String(typingSpeed)} onValueChange={value => setTypingSpeed(Number(value))} disabled={preferences.isPending}>
              <SelectTrigger id="typing-speed"><SelectValue /></SelectTrigger>
              <SelectContent>{TYPING_SPEEDS.map(speed => <SelectItem key={speed.value} value={String(speed.value)}>{speed.label} · {speed.value}×</SelectItem>)}</SelectContent>
            </Select>
            <p className="text-xs leading-6 text-muted-foreground">2 Beginner keeps your previous pace. Each next level increases by 0.5. Save preferences to sync this speed with the extension.</p>
          </div>}
          <div className="flex items-start justify-between gap-4 rounded-xl bg-secondary/50 p-4">
            <div>
              <Label htmlFor="cursor-moving">Objective moving arrow</Label>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                In the extension, the arrow travels to objective answers before selecting them.
                Disable to select objective answers straight away. Essay answers always use the moving arrow.
              </p>
            </div>
            <Switch id="cursor-moving" checked={cursorMoving} onCheckedChange={setCursorMoving} />
          </div>
          <div className="flex items-start justify-between gap-4 rounded-xl bg-secondary/50 p-4">
            <div>
              <Label htmlFor="answer-box">Answer box</Label>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">
                In the extension, a box on the page shows the question and its answer while answering.
                Disable to answer on the page without showing the box.
              </p>
            </div>
            <Switch id="answer-box" checked={answerBox} onCheckedChange={setAnswerBox} />
          </div>
          {!answerBox && <div className="rounded-xl border border-border p-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <Label htmlFor="error-notify">Notify when error</Label>
                <p className="mt-2 text-xs leading-6 text-muted-foreground">
                  With the answer box hidden, show on the exam page that an answer could not be found.
                </p>
              </div>
              <Switch id="error-notify" checked={errorNotify} onCheckedChange={setErrorNotify} />
            </div>
            {errorNotify && <ul id="error-notify-help" className="mt-4 list-disc space-y-1 pl-5 text-xs leading-6 text-muted-foreground">
              <li>One objective question per page: the extension moves to the next question page.</li>
              <li>Several objective questions on one page: it picks a random option on the next question. That pick is not saved or counted as an answer, and is replaced when that question is answered.</li>
              <li>Essay questions: it types “...” in the answer box.</li>
            </ul>}
          </div>}
          <Button type="submit" disabled={preferences.isPending}>
            {preferences.isPending ? "Saving…" : "Save preferences"}
          </Button>
          {preferences.isSuccess && (
            <p role="status" className="text-sm text-success">
              Preferences saved.
            </p>
          )}
          {preferences.isError && (
            <p role="alert" className="text-sm text-destructive">
              {preferences.error.message}
            </p>
          )}
        </form>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            change.mutate();
          }}
          className="space-y-5 rounded-2xl border border-border bg-card p-6"
        >
          <h2 className="font-display text-xl font-semibold">Change password</h2>
          <div className="space-y-2">
            <Label htmlFor="old-password">Old password</Label>
            <PasswordInput
              id="old-password"
              label="Old password"
              required
              autoComplete="current-password"
              value={old}
              onChange={(e) => setOld(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-password">New password</Label>
            <PasswordInput
              id="settings-password"
              label="New password"
              minLength={8}
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="settings-confirm">Confirm password</Label>
            <PasswordInput
              id="settings-confirm"
              label="Confirm password"
              minLength={8}
              required
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>
          <p className="text-xs leading-6 text-muted-foreground">
            Use at least 8 characters for your new password.
          </p>
          <Button variant="outline" disabled={change.isPending}>
            {change.isPending ? "Updating…" : "Update password"}
          </Button>
          {change.isSuccess && (
            <p role="status" className="text-sm text-success">
              Password updated.
            </p>
          )}
          {change.isError && (
            <p role="alert" className="text-sm text-destructive">
              {change.error.message}
            </p>
          )}
        </form>
      </div>
    </>
  );
}
