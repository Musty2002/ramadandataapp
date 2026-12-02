// RGC uses `status`; older responses used `success`.
export function getRgcPlans(data: any): any[] {
  if (!(data?.success === true || data?.status === true) || !Array.isArray(data?.data)) {
    throw new Error(data?.message || 'RGC returned an unexpected plan response')
  }
  return data.data
}