import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { budgets as budgetsApi } from '../lib/api';
import { useToast } from './ui/Toast';
import { Modal } from './ui/Modal';
import { Select } from './ui/Select';
import { CategorySelect } from './ui/CategorySelect';
import { SearchableSelect } from './ui/SearchableSelect';
import { MultiCategorySelect } from './ui/MultiCategorySelect';
import { useAuth } from '../contexts/AuthContext';
import { getSupportedCurrencies } from '../lib/fx';
import type { BudgetResponse, CategoryResponse, WalletResponse } from '../lib/types';

type FormState = {
  amount: string;
  period: 'weekly' | 'monthly';
  category_id: string;
  excluded_category_ids: string[];
  wallet_id: string;
  currency: string;
};

export function BudgetModal({
  open,
  budget,
  categories,
  wallets,
  onClose,
  onSaved,
}: {
  open: boolean;
  budget: BudgetResponse | null;
  categories: CategoryResponse[];
  wallets: WalletResponse[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const [saving, setSaving] = useState(false);
  const [currencies, setCurrencies] = useState<string[]>([]);
  const [form, setForm] = useState<FormState>({
    amount: '',
    period: 'monthly',
    category_id: '',
    excluded_category_ids: [],
    wallet_id: '',
    currency: '',
  });

  useEffect(() => {
    getSupportedCurrencies().then(setCurrencies);
  }, []);

  useEffect(() => {
    if (!open) return;
    setForm(budget
      ? {
        amount: String(budget.amount),
        period: budget.period,
        category_id: budget.category_id ?? '',
        excluded_category_ids: budget.excluded_category_ids,
        wallet_id: budget.wallet_id ?? '',
        currency: budget.currency,
      }
      : {
        amount: '',
        period: 'monthly',
        category_id: '',
        excluded_category_ids: [],
        wallet_id: '',
        currency: user?.global_currency ?? wallets[0]?.currency ?? 'USD',
      });
  }, [open, budget]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSave = async () => {
    if (!form.amount) return;
    setSaving(true);
    try {
      const data = {
        amount: Number(form.amount),
        period: form.period,
        category_id: form.category_id || undefined,
        excluded_category_ids: form.category_id ? [] : form.excluded_category_ids,
        wallet_id: form.wallet_id || undefined,
        currency: form.currency,
      };
      if (budget) {
        // null, not undefined: JSON drops undefined keys, so the PATCH could never clear the scope
        await budgetsApi.update(budget.id, {
          ...data,
          category_id: form.category_id || null,
          wallet_id: form.wallet_id || null,
        });
        toast(t('budgets.toastUpdated'), 'success');
      } else {
        await budgetsApi.create(data);
        toast(t('budgets.toastCreated'), 'success');
      }
      onClose();
      onSaved();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={budget ? t('budgets.modalEditTitle') : t('budgets.modalCreateTitle')}
      footer={
        <>
          <button className="btn btn-secondary btn-md" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn btn-primary btn-md" onClick={handleSave} disabled={saving || !form.amount || !form.currency}>
            {saving && <span className="btn-spinner" />}
            {budget ? t('budgets.saveChanges') : t('budgets.createBudget')}
          </button>
        </>
      }
    >
      <div className="input-group">
        <label className="input-label">{t('budgets.fieldAmount')}</label>
        <input
          className="input"
          type="number"
          step="0.01"
          placeholder="0.00"
          value={form.amount}
          onChange={(e) => setForm({ ...form, amount: e.target.value })}
          autoFocus
        />
      </div>
      <div className="input-group">
        <label className="input-label">{t('budgets.fieldPeriod')}</label>
        <Select
          value={form.period}
          onChange={(v) => setForm({ ...form, period: v as 'weekly' | 'monthly' })}
          options={[{ value: 'weekly', label: t('budgets.periodWeekly') }, { value: 'monthly', label: t('budgets.periodMonthly') }]}
        />
      </div>
      <div className="input-group">
        <label className="input-label">{t('budgets.fieldCategory')}</label>
        <CategorySelect
          value={form.category_id}
          categories={categories}
          onSelect={(cat) => setForm({ ...form, category_id: cat.id })}
          noneOption={{ label: t('budgets.allCategories'), onSelect: () => setForm({ ...form, category_id: '' }) }}
        />
      </div>
      {!form.category_id && (
        <div className="input-group">
          <label className="input-label">{t('budgets.fieldExclude')}</label>
          <MultiCategorySelect
            value={form.excluded_category_ids}
            categories={categories}
            onChange={(ids) => setForm({ ...form, excluded_category_ids: ids })}
            placeholder={t('budgets.excludeNone')}
            fullWidth
          />
          <span className="input-hint">{t('budgets.excludeHint')}</span>
        </div>
      )}
      <div className="input-group">
        <label className="input-label">{t('budgets.fieldWallet')}</label>
        <Select
          value={form.wallet_id}
          onChange={(v) => setForm({
            ...form,
            wallet_id: v,
            currency: wallets.find((w) => w.id === v)?.currency ?? form.currency,
          })}
          options={[{ value: '', label: t('budgets.allWallets') }, ...wallets.map((w) => ({ value: w.id, label: w.name }))]}
        />
      </div>
      <div className="input-group">
        <label className="input-label">{t('budgets.fieldCurrency')}</label>
        <SearchableSelect
          value={form.currency}
          onChange={(v) => setForm({ ...form, currency: v })}
          options={currencies.map((c) => ({ value: c, label: c }))}
          searchPlaceholder={t('wallets.currencySearchPlaceholder')}
        />
        <span className="input-hint">{t('budgets.currencyHint')}</span>
      </div>
    </Modal>
  );
}

export function DeleteBudgetModal({
  budget,
  onClose,
  onDeleted,
}: {
  budget: BudgetResponse | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  const handleDelete = async () => {
    if (!budget) return;
    setSaving(true);
    try {
      await budgetsApi.delete(budget.id);
      toast(t('budgets.toastDeleted'), 'success');
      onClose();
      onDeleted();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Failed', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={!!budget}
      onClose={onClose}
      title={t('budgets.deleteTitle')}
      footer={
        <>
          <button className="btn btn-secondary btn-md" onClick={onClose}>{t('common.cancel')}</button>
          <button className="btn btn-danger btn-md" onClick={handleDelete} disabled={saving}>
            {saving && <span className="btn-spinner" />} {t('common.delete')}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 14, color: 'var(--ink-mid)' }}>
        {t('budgets.deleteConfirm')}
      </p>
    </Modal>
  );
}
