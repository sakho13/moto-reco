'use client'

import { useEffect, useState } from 'react'
import type { MaintenanceType } from '@repo/shared-types'
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_CATEGORY_NAMES,
  MAINTENANCE_ITEMS_MASTER,
} from '@repo/shared-types'
import { getTodayDateString } from '@repo/shared-utils'
import { Button } from '@repo/ui/button'
import { Checkbox } from '@repo/ui/checkbox'
import { DateInput } from '@repo/ui/dateInput'
import { ErrorMessage } from '@repo/ui/errorMessage'
import { FormField } from '@repo/ui/formField'
import { Input } from '@repo/ui/input'
import { Textarea } from '@repo/ui/textarea'
import styles from './MaintenanceLogForm.module.css'
import { PeriodicInspectionKinds } from './PeriodicInspectionKinds'

export type MaintenanceLogFormData = {
  performedAt: string
  mileage: string
  memo: string
  selectedItems: MaintenanceType[]
  updateTotalMileage: boolean
}

export type MaintenanceLogFormProps = {
  initialData?: MaintenanceLogFormData
  onSubmit: (data: MaintenanceLogFormData) => Promise<void>
  isSubmitting: boolean
  error: string
  isEdit?: boolean
  totalMileage?: number
  /** 新規登録で最初から選んでおく項目（点検予定の「記録する」から開いたとき） */
  initialSelectedItems?: readonly MaintenanceType[]
}

export const MaintenanceLogForm = ({
  initialData,
  onSubmit,
  isSubmitting,
  error,
  isEdit = false,
  totalMileage,
  initialSelectedItems,
}: MaintenanceLogFormProps) => {
  const today = getTodayDateString()
  const [formData, setFormData] = useState<MaintenanceLogFormData>({
    performedAt: today,
    mileage: totalMileage?.toString() ?? '',
    memo: '',
    selectedItems: initialSelectedItems ? [...initialSelectedItems] : [],
    updateTotalMileage: false,
  })

  useEffect(() => {
    if (initialData) {
      setFormData(initialData)
    }
  }, [initialData])

  useEffect(() => {
    if (!isEdit && totalMileage !== undefined) {
      setFormData((prev) => ({
        ...prev,
        mileage: totalMileage.toString(),
      }))
    }
  }, [isEdit, totalMileage])

  const handleItemToggle = (type: MaintenanceType) => {
    setFormData((prev) => ({
      ...prev,
      selectedItems: prev.selectedItems.includes(type)
        ? prev.selectedItems.filter((t) => t !== type)
        : [...prev.selectedItems, type],
    }))
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    await onSubmit(formData)
  }

  const isUpdateTotalMileageDisabled =
    totalMileage !== undefined &&
    formData.mileage !== '' &&
    Number(formData.mileage) <= totalMileage

  const itemsByCategory = MAINTENANCE_CATEGORIES.map((category) => ({
    category,
    label: MAINTENANCE_CATEGORY_NAMES[category],
    items: MAINTENANCE_ITEMS_MASTER.filter(
      (item) => item.category === category
    ),
  }))

  return (
    <form onSubmit={handleSubmit} className="flex flex-col">
      <FormField label="実施日" htmlFor="performedAt" required>
        <DateInput
          id="performedAt"
          value={formData.performedAt}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, performedAt: e.target.value }))
          }
          max={today}
          required
          disabled={isSubmitting}
        />
      </FormField>

      <FormField label="実施時走行距離 (km)" htmlFor="mileage" required>
        <Input
          id="mileage"
          type="number"
          value={formData.mileage}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, mileage: e.target.value }))
          }
          min="0"
          step="1"
          required
          disabled={isSubmitting}
          placeholder="例: 5000"
        />
      </FormField>

      <FormField label="メモ" htmlFor="memo" helperText="最大500文字">
        <Textarea
          id="memo"
          value={formData.memo}
          onChange={(e) =>
            setFormData((prev) => ({ ...prev, memo: e.target.value }))
          }
          maxLength={500}
          disabled={isSubmitting}
          placeholder="例: オイル交換・チェーン注油"
          rows={3}
        />
      </FormField>

      <div className={styles.itemsSection}>
        <p className={styles.itemsLabel}>
          メンテナンス項目
          <span className={styles.itemsRequired} aria-label="必須">
            *
          </span>
        </p>

        <div className={styles.categories}>
          {itemsByCategory.map(({ category, label, items }) => (
            <div key={category}>
              <p className={styles.categoryLabel}>{label}</p>
              <div className={styles.categoryItems}>
                {items.map((item) => (
                  <div
                    key={item.type}
                    className={
                      item.type === 'PERIODIC_INSPECTION'
                        ? styles.itemWide
                        : styles.item
                    }
                  >
                    <Checkbox
                      id={`item-${item.type}`}
                      label={item.typeName}
                      checked={formData.selectedItems.includes(
                        item.type as MaintenanceType
                      )}
                      onChange={() =>
                        handleItemToggle(item.type as MaintenanceType)
                      }
                      disabled={isSubmitting}
                    />
                    {item.type === 'PERIODIC_INSPECTION' && (
                      <PeriodicInspectionKinds className={styles.itemKinds} />
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {!isEdit && totalMileage !== undefined && (
        <FormField label="" htmlFor="updateTotalMileage">
          <Checkbox
            id="updateTotalMileage"
            label="総走行距離を更新する"
            checked={formData.updateTotalMileage}
            onChange={(e) =>
              setFormData((prev) => ({
                ...prev,
                updateTotalMileage: e.target.checked,
              }))
            }
            disabled={isSubmitting || isUpdateTotalMileageDisabled}
          />
        </FormField>
      )}

      {error && <ErrorMessage>{error}</ErrorMessage>}

      <Button
        type="submit"
        disabled={isSubmitting || formData.selectedItems.length === 0}
        fullWidth
        loading={isSubmitting}
      >
        {isSubmitting
          ? isEdit
            ? '更新中...'
            : '登録中...'
          : isEdit
            ? '更新する'
            : '登録する'}
      </Button>
    </form>
  )
}
