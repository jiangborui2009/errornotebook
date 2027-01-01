import React, { useId } from 'react';
import { Field } from '../ui.jsx';

const CONTROLS = new Set(['input', 'textarea', 'select']);

// 讲题台专用表单字段：自动把 label 与输入框关联（无障碍 + 自动化测试可按标签定位）。
// 子元素不是单个输入控件时，需显式传 htmlFor 并给控件加 id。
export default function TeachField({ children, htmlFor, ...props }) {
  const autoId = useId();
  const isControl = React.isValidElement(children) && typeof children.type === 'string' && CONTROLS.has(children.type);
  const id = htmlFor || (isControl ? autoId : undefined);
  const control = isControl && !children.props.id ? React.cloneElement(children, { id }) : children;
  return (
    <Field htmlFor={id} {...props}>
      {control}
    </Field>
  );
}
