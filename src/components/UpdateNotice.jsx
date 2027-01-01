import React from 'react';
import Icon from './Icon.jsx';
import { Badge, Button, Modal } from './ui.jsx';
import { APP_VERSION, downloadLinksFor } from '../lib/updates.js';
import { detectUpdateEnvironment, updateActionHint, updateActionLabel } from '../lib/updater.js';

function progressPercent(installState) {
  const value = installState?.percent;
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function UpdateProgress({ installState }) {
  if (!installState || (!installState.phase && !installState.error)) return null;
  const percent = progressPercent(installState);
  const running = Boolean(installState.running);
  const error = installState.error;
  const text = error || installState.message || (running ? '处理中…' : '');
  if (!text && percent == null) return null;
  return (
    <div className={`update-progress ${error ? 'is-error' : ''}`} role="status" aria-live="polite">
      <div className="update-progress__bar">
        <span
          className={percent == null && running ? 'is-indeterminate' : ''}
          style={percent == null ? undefined : { width: `${percent}%` }}
        />
      </div>
      <p className="update-progress__text">
        <Icon name={error ? 'alert' : running ? 'download' : 'info'} size={14} />
        <span>{text}</span>
        {!error && percent != null && !new RegExp(`${percent}%`).test(text) ? <em>{percent}%</em> : null}
      </p>
    </div>
  );
}

export function UpdateBanner({
  update,
  notice,
  installState,
  onInstallUpdate,
  onOpenUpdate,
  onOpenNotice,
  onDismissUpdate,
  onDismissNotice,
}) {
  if (!update && !notice) return null;
  if (update) {
    const running = Boolean(installState?.running);
    const percent = progressPercent(installState);
    const subtitle =
      installState?.error ||
      (running && installState?.message) ||
      update.notes?.[0] ||
      '点击查看更新内容与下载方式';
    return (
      <div className="update-banner update-banner--update" role="status" aria-live="polite">
        <span className="update-banner__icon"><Icon name="sparkles" size={16} /></span>
        <div className="update-banner__body">
          <strong>发现新版本 v{update.latest}</strong>
          <span>{subtitle}</span>
        </div>
        <div className="update-banner__actions">
          <Button
            size="sm"
            variant="primary"
            icon="download"
            onClick={onInstallUpdate}
            loading={running}
          >
            {running ? (percent != null ? `更新中 ${percent}%` : '更新中…') : updateActionLabel()}
          </Button>
          <Button size="sm" variant="ghost" onClick={onOpenUpdate} disabled={running}>更新内容</Button>
          <button type="button" className="update-banner__close" onClick={onDismissUpdate} aria-label="忽略此版本">
            <Icon name="close" size={15} />
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className={`update-banner update-banner--notice ${notice.level === 'warning' ? 'is-warning' : ''}`} role="status" aria-live="polite">
      <span className="update-banner__icon"><Icon name={notice.level === 'warning' ? 'alert' : 'info'} size={16} /></span>
      <div className="update-banner__body">
        <strong>{notice.title}</strong>
        {notice.body && <span>{notice.body}</span>}
      </div>
      <div className="update-banner__actions">
        {notice.url && (
          <a className="btn btn--secondary btn--sm" href={notice.url} target="_blank" rel="noreferrer">
            <Icon name="external" size={14} /> 查看详情
          </a>
        )}
        <Button size="sm" variant="ghost" onClick={onOpenNotice}>查看</Button>
        <button type="button" className="update-banner__close" onClick={onDismissNotice} aria-label="关闭公告">
          <Icon name="close" size={15} />
        </button>
      </div>
    </div>
  );
}

export function UpdateModal({ open, update, notice, installState, onInstallUpdate, onClose, required = false }) {
  if (!open) return null;
  const links = update ? downloadLinksFor(update.downloads) : [];
  const env = detectUpdateEnvironment();
  const busy = Boolean(installState?.running);
  const percent = progressPercent(installState);
  const updateFooter = (
    <>
      {!required && <Button variant="secondary" onClick={onClose} disabled={busy}>稍后</Button>}
      <Button variant="primary" icon="download" onClick={onInstallUpdate} loading={busy}>
        {busy ? (percent != null ? `更新中 ${percent}%` : '更新中…') : updateActionLabel(env)}
      </Button>
    </>
  );
  return (
    <Modal
      open={open}
      onClose={onClose}
      dismissible={!required}
      title={update ? (required ? `必须更新到 v${update.latest}` : `发现新版本 v${update.latest}`) : notice?.title || '拾遗公告'}
      subtitle={update ? `当前版本 v${APP_VERSION}${update.releasedAt ? ` · 发布于 ${update.releasedAt}` : ''}` : notice?.level === 'warning' ? '重要提醒' : '来自拾遗的推送'}
      size="md"
      className={`update-modal ${required ? 'update-modal--required' : ''}`}
      footer={update ? updateFooter : <Button onClick={onClose}>知道了</Button>}
    >
      {update ? (
        <div className="update-modal__body">
          {required && (
            <p className="update-required-note">
              <Icon name="alert" size={15} />
              <span>当前渠道发现新版本：更新后可继续使用在线服务与最新功能。1.13 长期支持版（LTS）不会收到测试版推送；Beta 测试版可随时在「设置 → 版本与更新」切回 LTS。</span>
            </p>
          )}
          <div className="update-modal__version">
            <Badge tone="success">最新 v{update.latest}</Badge>
            <span>当前 v{APP_VERSION}</span>
          </div>
          {update.notes?.length > 0 && (
            <>
              <h4>本次更新内容</h4>
              <ul className="update-modal__notes">
                {update.notes.map((item, index) => (
                  <li key={index}>{item}</li>
                ))}
              </ul>
            </>
          )}
          <UpdateProgress installState={installState} />
          <p className="update-modal__hint">{updateActionHint(env)}</p>
          <div className="update-modal__links">
            <span>手动下载：</span>
            {links.map((link) => (
              <a key={link.url} href={link.url} target="_blank" rel="noreferrer">
                {link.label}
              </a>
            ))}
          </div>
        </div>
      ) : notice ? (
        <div className="update-modal__body">
          <p className="update-modal__notice">{notice.body}</p>
          {notice.url && (
            <div className="update-modal__downloads">
              <a className="btn btn--primary btn--sm" href={notice.url} target="_blank" rel="noreferrer">
                <Icon name="external" size={15} /> 查看详情
              </a>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
