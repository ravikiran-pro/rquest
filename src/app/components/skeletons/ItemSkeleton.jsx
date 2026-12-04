import React from 'react';
import PropTypes from 'prop-types';
import Bone from './Bone';
import './skeletons.css';

const VARIANTS = [
  'shop-card',
  'offering-card',
  'search-list-row',
  'conversation',
  'message',
  'order-card',
  'delivery-card',
  'notif-row',
  'notif-panel-row',
  'store-card',
  'product-row',
  'inventory-row',
  'catalog-pick',
  'record-card',
  'address-card',
  'product-tile',
  'section-chip',
  'table-row',
];

const ShopCardSkeleton = () => (
  <div className="rq-skel rq-skel-shop-card" aria-hidden="true">
    <Bone className="rq-skel-shop-card__cover" width="100%" height="100%" radius={0} />
    <div className="rq-skel-shop-card__body">
      <Bone width="72%" height={16} />
      <Bone width="48%" height={12} />
      <Bone width={88} height={22} pill />
      <div className="rq-skel-shop-card__actions">
        <Bone width="55%" height={38} radius={8} />
        <Bone width={38} height={38} radius={8} />
        <Bone width={38} height={38} radius={8} />
      </div>
    </div>
  </div>
);

const OfferingCardSkeleton = () => (
  <div className="rq-skel rq-skel-offering" aria-hidden="true">
    <Bone className="rq-skel-offering__cover" width="100%" height="100%" radius={0} />
    <div className="rq-skel-offering__body">
      <Bone width="40%" height={11} />
      <Bone width="85%" height={15} />
      <Bone width="55%" height={12} />
      <Bone width={72} height={18} />
      <Bone width="100%" height={36} radius={8} style={{ marginTop: 4 }} />
    </div>
  </div>
);

const SearchListRowSkeleton = () => (
  <div className="rq-skel rq-skel-list-row" aria-hidden="true">
    <Bone className="rq-skel-list-row__thumb" width={64} height={64} radius={8} />
    <div className="rq-skel-list-row__main">
      <Bone width="58%" height={15} />
      <div className="rq-skel-list-row__meta">
        <Bone width={72} height={12} />
        <Bone width={56} height={12} />
        <Bone width={48} height={12} />
      </div>
    </div>
    <div className="rq-skel-list-row__actions">
      <Bone width={96} height={36} radius={8} />
      <Bone width={36} height={36} radius={8} />
    </div>
  </div>
);

const ConversationSkeleton = () => (
  <div className="rq-skel rq-skel-conversation" aria-hidden="true">
    <Bone width={44} height={44} circle />
    <div className="rq-skel-conversation__main">
      <div className="rq-skel-conversation__top">
        <Bone width="46%" height={14} />
        <Bone width={36} height={11} />
      </div>
      <Bone width="78%" height={12} />
    </div>
  </div>
);

const MessageSkeleton = ({ outgoing = false }) => (
  <div
    className={`rq-skel rq-skel-message ${outgoing ? 'rq-skel-message--out' : 'rq-skel-message--in'}`}
    aria-hidden="true"
  >
    <Bone className="rq-skel-message__bubble" width="100%" height="100%" />
  </div>
);

MessageSkeleton.propTypes = { outgoing: PropTypes.bool };

const OrderCardSkeleton = () => (
  <div className="rq-skel rq-skel-order-card" aria-hidden="true">
    <div className="rq-skel-order-card__head">
      <Bone width={110} height={16} />
      <Bone width={72} height={22} pill />
    </div>
    <div className="rq-skel-order-card__lines">
      <Bone width="70%" height={12} />
      <Bone width="55%" height={12} />
      <Bone width="40%" height={12} />
    </div>
    <div className="rq-skel-order-card__foot">
      <Bone width={88} height={32} radius={8} />
      <Bone width={88} height={32} radius={8} />
    </div>
  </div>
);

const NotifRowSkeleton = ({ panel = false }) => (
  <div className={`rq-skel rq-skel-notif${panel ? ' rq-skel-notif--panel' : ''}`} aria-hidden="true">
    <Bone width={8} height={8} circle style={{ marginTop: 6 }} />
    <div className="rq-skel-notif__body">
      <Bone width="62%" height={13} />
      <Bone width="88%" height={11} />
      <Bone width={64} height={10} />
    </div>
  </div>
);

NotifRowSkeleton.propTypes = { panel: PropTypes.bool };

const StoreCardSkeleton = () => (
  <div className="rq-skel rq-skel-store-card" aria-hidden="true">
    <Bone className="rq-skel-store-card__cover" width="100%" height="100%" radius={0} />
    <div className="rq-skel-store-card__body">
      <Bone width="68%" height={15} />
      <Bone width="44%" height={12} />
      <Bone width={100} height={32} radius={8} style={{ marginTop: 4 }} />
    </div>
  </div>
);

const ProductRowSkeleton = ({ thumb = 64 }) => (
  <div className="rq-skel rq-skel-product-row" aria-hidden="true">
    <Bone width={20} height={20} radius={4} />
    <Bone width={thumb} height={thumb} radius={8} />
    <div className="rq-skel-product-row__main">
      <Bone width="70%" height={14} />
      <Bone width="35%" height={12} />
      <Bone width="55%" height={11} />
    </div>
    <Bone width={72} height={28} radius={8} />
  </div>
);

ProductRowSkeleton.propTypes = { thumb: PropTypes.number };

const CatalogPickSkeleton = () => (
  <div className="rq-skel rq-skel-catalog-pick" aria-hidden="true">
    <div className="rq-skel-catalog-pick__row">
      <Bone width={20} height={20} radius={4} />
      <Bone width={56} height={56} radius={8} />
      <div className="rq-skel-catalog-pick__main">
        <Bone width="72%" height={13} />
        <Bone width="42%" height={11} />
      </div>
    </div>
  </div>
);

const RecordCardSkeleton = () => (
  <div className="rq-skel rq-skel-record-card" aria-hidden="true">
    <div className="rq-skel-record-card__head">
      <Bone width={48} height={48} radius={8} />
      <div className="rq-skel-record-card__main">
        <Bone width="66%" height={14} />
        <Bone width="48%" height={11} />
      </div>
    </div>
    <div className="rq-skel-record-card__chips">
      <Bone width={64} height={22} pill />
      <Bone width={52} height={22} pill />
    </div>
    <div className="rq-skel-record-card__actions">
      <Bone width={72} height={32} radius={8} />
      <Bone width={72} height={32} radius={8} />
    </div>
  </div>
);

const AddressCardSkeleton = () => (
  <div className="rq-skel rq-skel-address-card" aria-hidden="true">
    <Bone width={56} height={20} pill />
    <Bone width="80%" height={14} />
    <Bone width="60%" height={12} />
    <Bone width="45%" height={12} />
  </div>
);

const ProductTileSkeleton = () => (
  <div className="rq-skel rq-skel-product-tile" aria-hidden="true">
    <Bone width={76} height={76} radius={8} />
    <div className="rq-skel-product-tile__main">
      <Bone width="78%" height={14} />
      <Bone width="42%" height={12} />
      <Bone width={64} height={18} />
    </div>
  </div>
);

const SectionChipSkeleton = () => <Bone width={88} height={28} pill />;

const TableRowSkeleton = () => (
  <div className="rq-skel rq-skel-table__row" aria-hidden="true">
    <Bone width={40} height={40} radius={8} />
    <Bone width="22%" height={13} />
    <Bone width="16%" height={13} />
    <Bone width="14%" height={13} />
    <Bone width="12%" height={13} />
    <Bone width={72} height={28} radius={8} style={{ marginLeft: 'auto' }} />
  </div>
);

/**
 * One layout-matched item placeholder.
 * Prefer ItemSkeletonList when rendering a loading collection.
 */
const ItemSkeleton = ({ variant = 'shop-card', outgoing, className = '' }) => {
  let node;
  switch (variant) {
    case 'shop-card':
      node = <ShopCardSkeleton />;
      break;
    case 'offering-card':
      node = <OfferingCardSkeleton />;
      break;
    case 'search-list-row':
      node = <SearchListRowSkeleton />;
      break;
    case 'conversation':
      node = <ConversationSkeleton />;
      break;
    case 'message':
      node = <MessageSkeleton outgoing={outgoing} />;
      break;
    case 'order-card':
    case 'delivery-card':
      node = <OrderCardSkeleton />;
      break;
    case 'notif-row':
      node = <NotifRowSkeleton />;
      break;
    case 'notif-panel-row':
      node = <NotifRowSkeleton panel />;
      break;
    case 'store-card':
      node = <StoreCardSkeleton />;
      break;
    case 'product-row':
      node = <ProductRowSkeleton thumb={64} />;
      break;
    case 'inventory-row':
      node = <ProductRowSkeleton thumb={40} />;
      break;
    case 'catalog-pick':
      node = <CatalogPickSkeleton />;
      break;
    case 'record-card':
      node = <RecordCardSkeleton />;
      break;
    case 'address-card':
      node = <AddressCardSkeleton />;
      break;
    case 'product-tile':
      node = <ProductTileSkeleton />;
      break;
    case 'section-chip':
      node = <SectionChipSkeleton />;
      break;
    case 'table-row':
      node = <TableRowSkeleton />;
      break;
    default:
      node = <ShopCardSkeleton />;
  }

  if (!className) return node;
  return <div className={className}>{node}</div>;
};

ItemSkeleton.propTypes = {
  variant: PropTypes.oneOf(VARIANTS),
  outgoing: PropTypes.bool,
  className: PropTypes.string,
};

export { VARIANTS };
export default ItemSkeleton;
