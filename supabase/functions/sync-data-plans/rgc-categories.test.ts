import { describe, expect, test } from 'bun:test'
import { rgcCategoryFor } from './rgc-categories'

describe('RGC category grouping', () => {
  test('SME 1 and SME 2 share the SME category', () => {
    expect(rgcCategoryFor('MTN SME', 'mtn')).toEqual({ id: 'sme', name: 'SME' })
    expect(rgcCategoryFor('MTN SME 1', 'mtn')).toEqual({ id: 'sme', name: 'SME' })
    expect(rgcCategoryFor('MTN SME 2', 'mtn')).toEqual({ id: 'sme', name: 'SME' })
    expect(rgcCategoryFor('AIRTEL SME II', 'airtel')).toEqual({ id: 'sme', name: 'SME' })
    expect(rgcCategoryFor('MTN SME 3', 'mtn')?.id).toBe('sme-3')
  })
  test('CG, cooperation and gifting are not merged', () => {
    expect(rgcCategoryFor('MTN CG', 'mtn')?.id).toBe('cg')
    expect(rgcCategoryFor('MTN COOPERATION', 'mtn')?.id).toBe('cooperation')
    expect(rgcCategoryFor('MTN GIFTING', 'mtn')?.id).toBe('gifting')
  })
  test('unusual categories get their own entry instead of being dropped', () => {
    expect(rgcCategoryFor('AIRTEL SMART CASH', 'airtel')).toEqual({ id: 'smart-cash', name: 'Smart Cash' })
    expect(rgcCategoryFor('9mobile', '9mobile')).toEqual({ id: 'general', name: 'General' })
  })
  test('plans from another network are excluded', () => {
    expect(rgcCategoryFor('AIRTEL CG', 'mtn')).toBeNull()
  })
})
