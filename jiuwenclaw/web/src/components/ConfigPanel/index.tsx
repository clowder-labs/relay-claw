import { useEffect, useLayoutEffect, useMemo, useState } from "react";
import { useTranslation } from 'react-i18next';

interface ConfigPanelProps {
  config: Record<string, unknown> | null;
  isConnected: boolean;
  onSaveConfig: (updates: Record<string, string>) => Promise<void>;
  /** 首次进入配置页时展开的分组 tag（如 third_party_api）；离开配置页时由 App 清空 */
  initialExpandGroupTag?: string | null;
}

interface ConfigGroup {
  tag: string;
  label: string;
  keys: [string, string][];
  order?: number;
}

const MODEL_DEFAULT_KEYS = new Set(["api_base", "api_key", "model", "model_provider"]);
const MODEL_VIDEO_KEYS = new Set(["video_api_base", "video_api_key", "video_model", "video_provider"]);
const MODEL_AUDIO_KEYS = new Set(["audio_api_base", "audio_api_key", "audio_model", "audio_provider"]);
const MODEL_VISION_KEYS = new Set(["vision_api_base", "vision_api_key", "vision_model", "vision_provider"]);
const EMBED_KEYS = new Set(["embed_api_base", "embed_api_key", "embed_model"]);
const EMAIL_KEYS = new Set(["email_address", "email_token"]);
const THIRD_PARTY_API_KEYS = new Set([
  "jina_api_key",
  "perplexity_api_key",
  "serper_api_key",
  "github_token",
]);
const REQUIRED_MODEL_FIELDS = ["api_base", "api_key", "model", "model_provider"] as const;
const REQUIRED_MODEL_FIELD_SET = new Set<string>(REQUIRED_MODEL_FIELDS);
const EVOLUTION_KEYS = new Set(["evolution_auto_scan"]);

function classifyKey(key: string): string {
  if (MODEL_DEFAULT_KEYS.has(key)) return "model_default";
  if (MODEL_VIDEO_KEYS.has(key)) return "model_video";
  if (MODEL_AUDIO_KEYS.has(key)) return "model_audio";
  if (MODEL_VISION_KEYS.has(key)) return "model_vision";
  if (EMBED_KEYS.has(key)) return "embed";
  if (THIRD_PARTY_API_KEYS.has(key)) return "third_party_api";
  if (EMAIL_KEYS.has(key)) return "email";
  if (EVOLUTION_KEYS.has(key)) return "evolution";
  if (key === "context_engine_enabled") return "context_engine";
  if (key === "permissions_enabled") return "permissions";
  if (key.startsWith("feishu")) return "feishu";
  return "other";
}

const MODEL_GROUP_TAGS = new Set(["model_default", "model_video", "model_audio", "model_vision"]);

function getGroupIcon(tag: string) {
  if (MODEL_GROUP_TAGS.has(tag)) {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3v4.5m4.5-4.5V6M3 10.5h18M4.5 6.75h15A1.5 1.5 0 0121 8.25v9A3.75 3.75 0 0117.25 21h-10.5A3.75 3.75 0 013 17.25v-9a1.5 1.5 0 011.5-1.5z" />
      </svg>
    );
  }
  if (tag === "email") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 7.5v9a2.25 2.25 0 01-2.25 2.25h-15A2.25 2.25 0 012.25 16.5v-9A2.25 2.25 0 014.5 5.25h15a2.25 2.25 0 012.25 2.25z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M3 7.5l8.1 6.075a1.5 1.5 0 001.8 0L21 7.5" />
      </svg>
    );
  }
  if (tag === "embed") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.5l8.5 4.75v9.5L12 21.5l-8.5-4.75v-9.5L12 2.5z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 12l8.5-4.75M12 12L3.5 7.25M12 12v9.5" />
      </svg>
    );
  }
  if (tag === "third_party_api") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 5.25h16.5A1.5 1.5 0 0121.75 6.75v10.5a1.5 1.5 0 01-1.5 1.5H3.75a1.5 1.5 0 01-1.5-1.5V6.75a1.5 1.5 0 011.5-1.5z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M7.5 9.75h9M7.5 14.25h5.25" />
      </svg>
    );
  }
  if (tag === "evolution") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
      </svg>
    );
  }
  if (tag === "context_engine") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 3v11.25A2.25 2.25 0 006 16.5h2.25M3.75 3h-1.5m1.5 0h16.5m0 0h1.5m-1.5 0v11.25A2.25 2.25 0 0118 16.5h-2.25m-7.5 0h7.5m-7.5 0l-1 3m8.5-3l1 3m0 0l.5 1.5m-.5-1.5h-9.5m0 0l-.5 1.5" />
      </svg>
    );
  }
  if (tag === "permissions") {
    return (
      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
      </svg>
    );
  }
  return (
    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 6h9m-9 6h9m-9 6h9M3.75 6h.008v.008H3.75V6zm0 6h.008v.008H3.75V12zm0 6h.008v.008H3.75V18z" />
    </svg>
  );
}

/** Returns the tone identifier for CSS styling via data-tone attribute */
function getGroupTone(tag: string): string {
  const toneMap: Record<string, string> = {
    model_default: "blue", model_video: "violet", model_audio: "orange",
    model_vision: "teal", embed: "cyan", third_party_api: "indigo",
    evolution: "amber", context_engine: "sky", permissions: "rose",
    email: "emerald",
  };
  return toneMap[tag] ?? "muted";
}

function isBooleanKey(key: string): boolean {
  return EVOLUTION_KEYS.has(key) || key === "context_engine_enabled" || key === "permissions_enabled";
}

function parseBoolValue(value: string): boolean {
  return value.toLowerCase() === "true" || value === "1";
}

const BOOL_KEY_LABELS: Record<string, string> = {
  evolution_auto_scan: "自动检测可演进信号",
  context_engine_enabled: "启用",
  permissions_enabled: "启用",
};

function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  return (
    lower.includes("key") ||
    lower.includes("secret") ||
    lower.includes("token") ||
    lower.includes("password")
  );
}

function normalizeConfigValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  if (typeof value === "number") return String(value);
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

function getGroupMeta(t: (key: string) => string): Record<string, { label: string; order: number; hint: string }> {
  return {
    model_default: { label: t('config.groups.modelDefault.label'), order: 0, hint: t('config.groups.modelDefault.hint') },
    model_video: { label: t('config.groups.modelVideo.label'), order: 1, hint: t('config.groups.modelVideo.hint') },
    model_audio: { label: t('config.groups.modelAudio.label'), order: 2, hint: t('config.groups.modelAudio.hint') },
    model_vision: { label: t('config.groups.modelVision.label'), order: 3, hint: t('config.groups.modelVision.hint') },
    embed: { label: t('config.groups.embed.label'), order: 4, hint: t('config.groups.embed.hint') },
    third_party_api: { label: t('config.groups.thirdParty.label'), order: 5, hint: t('config.groups.thirdParty.hint') },
    evolution: { label: t('config.groups.evolution.label'), order: 6, hint: t('config.groups.evolution.hint') },
    context_engine: { label: t('config.groups.contextEngine.label'), order: 7, hint: t('config.groups.contextEngine.hint') },
    permissions: { label: t('config.groups.permissions.label'), order: 8, hint: t('config.groups.permissions.hint') },
    email: { label: t('config.groups.email.label'), order: 9, hint: t('config.groups.email.hint') },
    other: { label: t('config.groups.other.label'), order: 10, hint: t('config.groups.other.hint') },
  };
}

function isRequiredModelField(key: string): boolean {
  return REQUIRED_MODEL_FIELD_SET.has(key);
}

function isProviderKey(key: string): boolean {
  return key.endsWith("_provider");
}

/** 表格列显示用：video_api_base -> api_base，避免与分组标题重复 */
function getKeyDisplayLabel(key: string): string {
  const m = key.match(/^(video|audio|vision)_(.+)$/);
  if (m) return m[2];
  return BOOL_KEY_LABELS[key] ?? key;
}

function GroupSection({
  group,
  draftValues,
  onChange,
  defaultOpen,
  t,
  nested = false,
}: {
  group: ConfigGroup;
  draftValues: Record<string, string>;
  onChange: (key: string, value: string) => void;
  defaultOpen: boolean;
  t: (key: string, options?: Record<string, unknown>) => string;
  nested?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [visibleFields, setVisibleFields] = useState<Record<string, boolean>>({});
  const tone = getGroupTone(group.tag);
  const groupMeta = getGroupMeta(t);
  const hint = groupMeta[group.tag]?.hint ?? t('config.groupFallback');

  const toggleFieldVisible = (key: string) => {
    setVisibleFields((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <div
      id={nested ? undefined : `config-group-${group.tag}`}
      className={`config-group ${nested ? "config-group--nested" : ""}`}
      data-tone={tone}
    >
      <button
        onClick={() => setOpen(!open)}
        className={`config-group-header ${nested ? "config-group-header--nested" : ""}`}
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="config-group-icon" data-tone={tone}>
            {getGroupIcon(group.tag)}
          </span>
          <span className="min-w-0 text-left">
            <span className="block font-medium">{group.label}</span>
            <span className="config-group-hint">{hint}</span>
          </span>
        </span>
        <span className="flex items-center gap-2 ml-3">
          <span className="config-badge">
            {t('config.itemsCount', { count: group.keys.length })}
          </span>
          <svg
            className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      <div className={`collapsible ${open ? "is-open" : ""}`}>
        <table className="config-table">
          <tbody>
            {group.keys.map(([key, value]) => (
              <tr key={key} className="config-row">
                <td className="config-row-key" title={key}>{getKeyDisplayLabel(key)}</td>
                <td className="config-row-value">
                  {isBooleanKey(key) ? (
                    <div className="flex items-center gap-2">
                      <span className={`config-required-mark ${isRequiredModelField(key) ? "" : "invisible"}`} aria-hidden="true">*</span>
                      <div className="h-[calc(1.25rem+16px)] flex items-center">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={parseBoolValue(draftValues[key] ?? value)}
                          onClick={() => onChange(key, parseBoolValue(draftValues[key] ?? value) ? "false" : "true")}
                          title={BOOL_KEY_LABELS[key] ?? key}
                          className={`config-toggle ${parseBoolValue(draftValues[key] ?? value) ? "is-on" : ""}`}
                        >
                          <span className={`config-toggle-knob ${parseBoolValue(draftValues[key] ?? value) ? "translate-x-4" : "translate-x-0"}`} />
                        </button>
                      </div>
                    </div>
                  ) : isProviderKey(key) ? (
                    <div className="flex items-center gap-2">
                      <span className={`config-required-mark ${isRequiredModelField(key) ? "" : "invisible"}`} aria-hidden="true">*</span>
                      <div className="flex-1">
                        <select
                          value={draftValues[key] ?? value}
                          onChange={(e) => onChange(key, e.target.value)}
                          className="config-field"
                        >
                          <option value="" disabled>{t('config.selectModelProvider')}</option>
                          <option value="OpenAI">OpenAI</option>
                          {!key.includes('video_') && !key.includes('audio_') && !key.includes('vision_') && (
                            <>
                              <option value="DashScope">DashScope</option>
                              <option value="SiliconFlow">SiliconFlow</option>
                            </>
                          )}
                        </select>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className={`config-required-mark ${isRequiredModelField(key) ? "" : "invisible"}`} aria-hidden="true">*</span>
                      <div className="relative flex-1">
                        <input
                          type={isSensitiveKey(key) && !visibleFields[key] ? "password" : "text"}
                          value={draftValues[key] ?? value}
                          onChange={(e) => onChange(key, e.target.value)}
                          placeholder={t('config.enterValue')}
                          className={`config-field ${isSensitiveKey(key) ? "pr-10" : ""}`}
                        />
                        {isSensitiveKey(key) ? (
                          <button
                            type="button"
                            onClick={() => toggleFieldVisible(key)}
                            className="config-field-toggle"
                            aria-label={visibleFields[key] ? t('config.hideValue') : t('config.showValue')}
                            title={visibleFields[key] ? t('config.hideValue') : t('config.showValue')}
                          >
                            {visibleFields[key] ? (
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M10.58 10.58A2 2 0 0013.42 13.42" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M9.88 5.09A10.94 10.94 0 0112 4.9c5.05 0 9.27 3.11 10.5 7.5a11.6 11.6 0 01-3.06 4.88" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M6.61 6.61A11.6 11.6 0 001.5 12.4c.53 1.9 1.63 3.56 3.11 4.79" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M14.12 14.12a3 3 0 01-4.24-4.24" />
                              </svg>
                            ) : (
                              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M1.5 12s3.75-7.5 10.5-7.5S22.5 12 22.5 12s-3.75 7.5-10.5 7.5S1.5 12 1.5 12z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            )}
                          </button>
                        ) : null}
                      </div>
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** 模型配置父级：把默认/视频/音频/视觉四个子分组收拢在「模型配置」下 */
function ModelConfigSection({
  modelGroups,
  draftValues,
  onChange,
  t,
}: {
  modelGroups: ConfigGroup[];
  draftValues: Record<string, string>;
  onChange: (key: string, value: string) => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  const [open, setOpen] = useState(true);
  const totalItems = modelGroups.reduce((s, g) => s + g.keys.length, 0);

  return (
    <div className="config-group" data-tone="blue">
      <button
        onClick={() => setOpen(!open)}
        className="config-group-header"
      >
        <span className="flex items-center gap-3 min-w-0">
          <span className="config-group-icon" data-tone="blue">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={1.8}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M9.75 3v4.5m4.5-4.5V6M3 10.5h18M4.5 6.75h15A1.5 1.5 0 0121 8.25v9A3.75 3.75 0 0117.25 21h-10.5A3.75 3.75 0 013 17.25v-9a1.5 1.5 0 011.5-1.5z" />
            </svg>
          </span>
          <span className="min-w-0 text-left">
            <span className="block font-medium">{t('config.groups.model.label')}</span>
            <span className="config-group-hint">{t('config.groups.model.hint')}</span>
          </span>
        </span>
        <span className="flex items-center gap-2 ml-3">
          <span className="config-badge">
            {t('config.itemsCount', { count: totalItems })}
          </span>
          <svg
            className={`w-4 h-4 transition-transform ${open ? "rotate-180" : ""}`}
            fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
          </svg>
        </span>
      </button>
      <div className={`collapsible ${open ? "is-open" : ""}`}>
        <div className="config-group-body">
          {modelGroups.map((group) => (
            <GroupSection
              key={group.tag}
              group={group}
              draftValues={draftValues}
              onChange={onChange}
              defaultOpen={group.tag === "model_default"}
              t={t}
              nested
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ConfigPanel({
  config,
  isConnected,
  onSaveConfig,
  initialExpandGroupTag = null,
}: ConfigPanelProps) {
  const { t } = useTranslation();
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedConfig = useMemo<Record<string, string>>(() => {
    if (!config) return {};
    const next: Record<string, string> = {};
    for (const [key, value] of Object.entries(config)) {
      next[key] = normalizeConfigValue(value);
    }
    return next;
  }, [config]);

  useEffect(() => {
    setDraftValues(normalizedConfig);
    setError(null);
  }, [normalizedConfig]);

  const groups = useMemo<ConfigGroup[]>(() => {
    if (!Object.keys(normalizedConfig).length) return [];
    const buckets: Record<string, [string, string][]> = {};
    for (const [key, value] of Object.entries(normalizedConfig)) {
      const tag = classifyKey(key);
      // 临时注释：先隐藏邮件配置，后续需要时可恢复。
      if (tag === "email") continue;
      // 飞书配置已迁移到 ChannelsPanel 管理，这里不再展示。
      if (tag === "feishu") continue;
      (buckets[tag] ??= []).push([key, value]);
    }
    for (const entries of Object.values(buckets)) {
      entries.sort(([a], [b]) => a.localeCompare(b));
    }
    const groupMeta = getGroupMeta(t);
    return Object.entries(buckets)
      .map(([tag, keys]) => ({ tag, label: groupMeta[tag]?.label ?? tag, keys, order: groupMeta[tag]?.order ?? 99 }))
      .sort((a, b) => a.order - b.order);
  }, [normalizedConfig, t]);

  const { modelGroups, otherGroups } = useMemo(() => {
    const model: ConfigGroup[] = [];
    const other: ConfigGroup[] = [];
    for (const g of groups) {
      if (MODEL_GROUP_TAGS.has(g.tag)) model.push(g);
      else other.push(g);
    }
    return { modelGroups: model, otherGroups: other };
  }, [groups]);

  useLayoutEffect(() => {
    if (!initialExpandGroupTag) return;
    const hasGroup = groups.some((g) => g.tag === initialExpandGroupTag);
    if (!hasGroup) return;
    const el = document.getElementById(`config-group-${initialExpandGroupTag}`);
    el?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [groups, initialExpandGroupTag]);

  const totalItems = useMemo(() => groups.reduce((sum, group) => sum + group.keys.length, 0), [groups]);
  const topLevelGroupCount = (modelGroups.length > 0 ? 1 : 0) + otherGroups.length;
  const hasChanges = useMemo(() => {
    const keys = Object.keys(normalizedConfig);
    return keys.some((key) => (draftValues[key] ?? "") !== normalizedConfig[key]);
  }, [draftValues, normalizedConfig]);
  const missingRequiredModelFields = useMemo(
    () => REQUIRED_MODEL_FIELDS.filter((key) => !(draftValues[key] ?? "").trim()),
    [draftValues],
  );
  const hasMissingRequiredModelFields = missingRequiredModelFields.length > 0;

  const handleFieldChange = (key: string, value: string) => {
    setDraftValues((prev) => ({ ...prev, [key]: value }));
    if (error) {
      setError(null);
    }
  };

  const handleCancel = () => {
    if (!hasChanges) return;
    setDraftValues(normalizedConfig);
    setError(null);
  };

  const handleSaveAndRestart = async () => {
    if (!hasChanges || saving) return;
    if (hasMissingRequiredModelFields) {
      setError(t('config.errors.requiredModelFields', { fields: missingRequiredModelFields.join('、') }));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveConfig(draftValues);
    } catch (saveError) {
      const message = saveError instanceof Error ? saveError.message : t('config.errors.saveFailed');
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex-1 min-h-0">
      <div className="card w-full h-full flex flex-col">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg font-semibold">{t('config.title')}</h2>
            <p className="text-sm text-text-muted mt-1">
              {t('config.subtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={!hasChanges || saving}
              className="btn !px-3 !py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {t('common.cancel')}
            </button>
            <button
              type="button"
              onClick={() => void handleSaveAndRestart()}
              disabled={!hasChanges || saving || !isConnected || hasMissingRequiredModelFields}
              className="btn primary !px-3 !py-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {saving ? t('common.saving') : t('common.save')}
            </button>
          </div>
        </div>
        {error ? (
          <div className="config-alert config-alert--danger">
            {error}
          </div>
        ) : null}
        {!error && hasMissingRequiredModelFields ? (
          <div className="config-alert config-alert--danger">
            {t('config.requiredIncomplete')}: {missingRequiredModelFields.join('、')}
          </div>
        ) : null}

        {!groups.length ? (
          <div className="text-sm text-text-muted flex-1 min-h-0">
            {t('config.empty')}
          </div>
        ) : (
          <div className="space-y-3 flex-1 min-h-0 overflow-auto pr-1">
            <div className="flex items-center justify-between text-xs text-text-muted px-1">
              <span>{t('config.groupsCount', { count: topLevelGroupCount })}</span>
              <span className="mono">{t('config.paramsCount', { count: totalItems })}</span>
            </div>
            {modelGroups.length > 0 && (
              <ModelConfigSection
                modelGroups={modelGroups}
                draftValues={draftValues}
                onChange={handleFieldChange}
                t={t}
              />
            )}
            {otherGroups.map((group) => (
              <GroupSection
                key={group.tag}
                group={group}
                draftValues={draftValues}
                onChange={handleFieldChange}
                defaultOpen={
                  initialExpandGroupTag != null && group.tag === initialExpandGroupTag
                }
                t={t}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
