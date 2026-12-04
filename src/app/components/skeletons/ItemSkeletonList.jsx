import React from 'react';
import PropTypes from 'prop-types';
import ItemSkeleton, { VARIANTS } from './ItemSkeleton';
import './skeletons.css';

const LAYOUT_CLASS = {
  list: 'rq-skel-list',
  grid: 'rq-skel-grid',
  'grid-tight': 'rq-skel-grid rq-skel-grid--tight',
  'grid-products': 'rq-skel-grid rq-skel-grid--products',
  messages: 'rq-skel-messages',
  chips: 'rq-skel-chips',
  table: 'rq-skel-table',
  // Host page supplies its own grid/list class via className
  none: '',
};

const DEFAULT_LAYOUT = {
  'shop-card': 'grid',
  'offering-card': 'grid',
  'search-list-row': 'list',
  conversation: 'list',
  message: 'messages',
  'order-card': 'list',
  'delivery-card': 'list',
  'notif-row': 'list',
  'notif-panel-row': 'list',
  'store-card': 'grid',
  'product-row': 'list',
  'inventory-row': 'list',
  'catalog-pick': 'grid-tight',
  'record-card': 'list',
  'address-card': 'grid',
  'product-tile': 'list',
  'section-chip': 'chips',
  'table-row': 'table',
};

/**
 * Renders count item-shaped skeletons in a matching layout.
 * Use instead of centered Spin / generic Skeleton paragraphs for collections.
 */
const ItemSkeletonList = ({
  variant = 'shop-card',
  count = 6,
  layout,
  className = '',
  label = 'Loading',
  style,
}) => {
  const layoutKey = layout || DEFAULT_LAYOUT[variant] || 'list';
  const layoutClass = LAYOUT_CLASS[layoutKey] || LAYOUT_CLASS.list;
  const items = Array.from({ length: Math.max(1, count) }, (_, i) => {
    // Alternate message alignment for a natural thread look
    const outgoing = variant === 'message' ? i % 2 === 1 : undefined;
    return <ItemSkeleton key={i} variant={variant} outgoing={outgoing} />;
  });

  return (
    <div
      className={`rq-skel ${layoutClass} ${className}`.trim()}
      style={style}
      role="status"
      aria-busy="true"
      aria-live="polite"
      aria-label={label}
    >
      {items}
    </div>
  );
};

ItemSkeletonList.propTypes = {
  variant: PropTypes.oneOf(VARIANTS),
  count: PropTypes.number,
  layout: PropTypes.oneOf(Object.keys(LAYOUT_CLASS)),
  className: PropTypes.string,
  label: PropTypes.string,
  style: PropTypes.object,
};

export default ItemSkeletonList;
