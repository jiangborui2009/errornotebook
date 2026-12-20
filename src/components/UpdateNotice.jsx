import React from 'react';
import Icon from './Icon.jsx';
import { Badge, Button, Modal } from './ui.jsx';
import { APP_VERSION, downloadLinksFor } from '../lib/updates.js';

export function UpdateBanner({ update, notice, onOpenUpdate, onOpenNotice, onDismissUpdate, onDismissNotice }) {
  if (!update && !notice) return null;
  if (update) {
    return (
      <div className="update-banner update-banner--update" role="status" aria-live="polite">
        <span className="update-banner__icon"><Icon name="sparkles" size={16} /></span>
        <div className="update-banner__body">
          <strong>发现新版本 v{update.latest}</strong>
          <span>{update.notes?.[0] || '点击查看更新内容与下载方式'}</span>
        </div>
        <div className="update-banner__actions">
          <Button size="sm" variant="primary" icon="download" onClick={onOpenUpdate}>查看更新</Button>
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

export function UpdateModal({ open, update, notice, onClose }) {
  if (!open) return null;
  const links = update ? downloadLinksFor(update.downloads) : [];
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={update ? `发现新版本 v${update.latest}` : notice?.title || '拾遗公告'}
      subtitle={update ? `当前版本 v${APP_VERSION}${update.releasedAt ? ` · 发布于 ${update.releasedAt}` : ''}` : notice?.level === 'warning' ? '重要提醒' : '来自拾遗的推送'}
      size="md"
      className="update-modal"
      footer={<Button onClick={onClose}>知道了</Button>}
    >
      {update ? (
        <div className="update-modal__body">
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
          <div className="update-modal__downloads">
            {links.map((link) => (
              <a key={link.url} className="btn btn--primary btn--sm" href={link.url} target="_blank" rel="noreferrer">
                <Icon name="download" size={15} /> {link.label}
              </a>
            ))}
          </div>
          <p className="update-modal__hint">下载后按原来的方式覆盖安装即可，本机错题、设置与 API Key 都会保留。</p>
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
