import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Plus, Pencil, Trash2, TrendingUp } from 'lucide-react';
import { budgets as budgetsApi, categories as categoriesApi, wallets as walletsApi } from '../lib/api';
import { useToast } from '../components/ui/Toast';
import { BudgetModal, DeleteBudgetModal } from '../components/BudgetModal';
import { EditContextMenu, useEditContextMenu } from '../components/EditContextMenu';
import type { BudgetResponse, CategoryResponse, WalletResponse } from '../lib/types';
import { fmt } from '../lib/utils';

export function BudgetsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [budgets, setBudgets] = useState<BudgetResponse[]>([]);
  const [categories, setCategories] = useState<CategoryResponse[]>([]);
  const [wallets, setWallets] = useState<WalletResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [editBudget, setEditBudget] = useState<BudgetResponse | null>(null);
  const [deleteBudget, setDeleteBudget] = useState<BudgetResponse | null>(null);
  const budgetMenu = useEditContextMenu<BudgetResponse>();

  const load = async () => {
    setLoading(true);
    try {
      const [b, c, w] = await Promise.all([budgetsApi.list(), categoriesApi.list(), walletsApi.list()]);
      setBudgets(b);
      setCategories(c);
      setWallets(w);
    } catch {
      toast(t('budgets.toastLoadFailed'), 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const openCreate = () => {
    setEditBudget(null);
    setShowCreate(true);
  };

  const getCategoryName = (id: string | null) =>
    id ? (categories.find((c) => c.id === id)?.name ?? 'Unknown') : null;

  const getWalletName = (id: string | null) =>
    id ? (wallets.find((w) => w.id === id)?.name ?? 'Unknown') : null;

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('budgets.title')}</h1>
          <p className="page-subtitle">{t('budgets.subtitle')}</p>
        </div>
        <div className="page-actions">
          <button className="btn btn-primary btn-md" onClick={openCreate}>
            <Plus size={16} /> {t('budgets.new')}
          </button>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {[...Array(3)].map((_, i) => <div key={i} className="skeleton" style={{ height: 140, borderRadius: 14 }} />)}
        </div>
      ) : budgets.length === 0 ? (
        <div className="empty-state">
          <TrendingUp size={48} className="empty-state-icon" />
          <p className="empty-state-title">{t('budgets.emptyTitle')}</p>
          <p className="empty-state-desc">{t('budgets.emptyDesc')}</p>
          <button className="btn btn-primary btn-md" onClick={openCreate} style={{ marginTop: 8 }}>
            <Plus size={16} /> {t('budgets.createBudget')}
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 16 }}>
          {budgets.map((b) => {
            const pct = Math.min(b.percentage_used, 100);
            const isWarning = b.percentage_used >= 80 && !b.is_over_budget;
            const barColor = b.is_over_budget ? 'var(--rose)' : isWarning ? 'var(--amber)' : 'var(--forest)';

            return (
              <div
                key={b.id}
                onContextMenu={(e) => budgetMenu.open(e, b)}
                style={{
                  background: 'var(--surface)',
                  borderRadius: 16,
                  border: `1px solid ${b.is_over_budget ? 'var(--rose-light)' : 'var(--cream-darker)'}`,
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 14,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                      <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--ink)' }}>
                        {getCategoryName(b.category_id) ?? 'Overall'}
                      </span>
                      {b.is_over_budget && (
                        <span className="badge badge-red">
                          <AlertTriangle size={10} /> {t('budgets.badgeOver')}
                        </span>
                      )}
                      {isWarning && (
                        <span className="badge badge-amber">
                          <AlertTriangle size={10} /> {t('budgets.badgeNear')}
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 12, color: 'var(--ink-faint)' }}>
                      {b.period === 'monthly' ? t('budgets.periodMonthly') : t('budgets.periodWeekly')}
                      {getWalletName(b.wallet_id) ? ` · ${getWalletName(b.wallet_id)}` : ''}
                    </span>
                    {b.excluded_category_ids.length > 0 && (
                      <span style={{ display: 'block', fontSize: 12, color: 'var(--ink-faint)' }}>
                        {t('budgets.excludes', { names: b.excluded_category_ids.map(getCategoryName).join(', ') })}
                      </span>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="icon-btn" onClick={() => setEditBudget(b)}><Pencil size={13} /></button>
                    <button className="icon-btn" onClick={() => setDeleteBudget(b)} style={{ color: 'var(--rose)' }}><Trash2 size={13} /></button>
                  </div>
                </div>

                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontSize: 13, color: 'var(--ink-mid)' }}>
                      {t('budgets.spent', { amount: fmt(b.spent, b.currency) })}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink)' }}>
                      {t('budgets.limit', { amount: fmt(b.amount, b.currency) })}
                    </span>
                  </div>
                  <div className="progress-bar">
                    <div
                      className="progress-fill"
                      style={{ width: `${pct}%`, background: barColor }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
                    <span style={{ fontSize: 12, color: barColor, fontWeight: 500 }}>
                      {t('budgets.pctUsed', { pct: b.percentage_used.toFixed(0) })}
                    </span>
                    <span style={{ fontSize: 12, color: b.is_over_budget ? 'var(--rose)' : 'var(--ink-faint)' }}>
                      {b.is_over_budget
                        ? t('budgets.over', { amount: fmt(Math.abs(b.remaining), b.currency) })
                        : t('budgets.remaining', { amount: fmt(b.remaining, b.currency) })}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <BudgetModal
        open={showCreate || !!editBudget}
        budget={editBudget}
        categories={categories}
        wallets={wallets}
        onClose={() => { setShowCreate(false); setEditBudget(null); }}
        onSaved={load}
      />
      <DeleteBudgetModal budget={deleteBudget} onClose={() => setDeleteBudget(null)} onDeleted={load} />
      <EditContextMenu
        state={budgetMenu.state}
        label={t('budgets.modalEditTitle')}
        onEdit={() => setEditBudget(budgetMenu.state?.item ?? null)}
        deleteLabel={t('budgets.deleteTitle')}
        onDelete={() => setDeleteBudget(budgetMenu.state?.item ?? null)}
        onClose={budgetMenu.close}
      />
    </div>
  );
}
