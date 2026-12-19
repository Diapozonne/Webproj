"use server"

import {
  addMedia as addMediaAction,
  approvePrice as approvePriceAction,
  createOrder as createOrderAction,
  declineOrder as declineOrderAction,
  forceStatus as forceStatusAction,
  proposePrice as proposePriceAction,
  rejectPrice as rejectPriceAction,
  runAutoAssign as runAutoAssignAction,
  runManualAssign as runManualAssignAction,
  runPublishPool as runPublishPoolAction,
  runRelease as runReleaseAction,
  sendMessage as sendMessageAction,
  transitionOrder as transitionOrderAction,
} from "@/server/orders"
import {
  addNote as addNoteAction,
  createStaff as createStaffAction,
  resetAccess as resetAccessAction,
  setEmployment as setEmploymentAction,
  updateEmployee as updateEmployeeAction,
  verifyMaster as verifyMasterAction,
} from "@/server/staff"
import {
  createCategory as createCategoryAction,
  createFault as createFaultAction,
  createZone as createZoneAction,
  markPayoutPaid as markPayoutPaidAction,
  moderateReview as moderateReviewAction,
  savePermissions as savePermissionsAction,
  saveSettings as saveSettingsAction,
  saveTariff as saveTariffAction,
  setBlocked as setBlockedAction,
} from "@/server/admin"
import {
  markNotificationsRead as markNotificationsReadAction,
  saveAddress as saveAddressAction,
  setOnline as setOnlineAction,
  updateMasterSelf as updateMasterSelfAction,
  updateProfile as updateProfileAction,
} from "@/server/account"

export async function createOrder(input: Parameters<typeof createOrderAction>[0]) {
  return createOrderAction(input)
}
export async function transitionOrder(input: Parameters<typeof transitionOrderAction>[0]) {
  return transitionOrderAction(input)
}
export async function declineOrder(orderId: string, comment: string) {
  return declineOrderAction(orderId, comment)
}
export async function approvePrice(orderId: string) {
  return approvePriceAction(orderId)
}
export async function rejectPrice(orderId: string, comment: string) {
  return rejectPriceAction(orderId, comment)
}
export async function proposePrice(orderId: string, price: number) {
  return proposePriceAction(orderId, price)
}
export async function forceStatus(input: Parameters<typeof forceStatusAction>[0]) {
  return forceStatusAction(input)
}
export async function sendMessage(orderId: string, body: string) {
  return sendMessageAction(orderId, body)
}
export async function addMedia(orderId: string, url: string, kind: Parameters<typeof addMediaAction>[2]) {
  return addMediaAction(orderId, url, kind)
}
export async function runAutoAssign(orderId: string) {
  return runAutoAssignAction(orderId)
}
export async function runManualAssign(orderId: string, masterId: string) {
  return runManualAssignAction(orderId, masterId)
}
export async function runPublishPool(orderId: string) {
  return runPublishPoolAction(orderId)
}
export async function runRelease(orderId: string, comment: string) {
  return runReleaseAction(orderId, comment)
}

export async function createStaff(input: Parameters<typeof createStaffAction>[0]) {
  return createStaffAction(input)
}
export async function setEmployment(input: Parameters<typeof setEmploymentAction>[0]) {
  return setEmploymentAction(input)
}
export async function verifyMaster(userId: string, confirm: boolean) {
  return verifyMasterAction(userId, confirm)
}
export async function updateEmployee(input: Parameters<typeof updateEmployeeAction>[0]) {
  return updateEmployeeAction(input)
}
export async function addNote(userId: string, body: string) {
  return addNoteAction(userId, body)
}
export async function resetAccess(userId: string, confirm: boolean) {
  return resetAccessAction(userId, confirm)
}

export async function setBlocked(userId: string, blocked: boolean, confirm: boolean) {
  return setBlockedAction(userId, blocked, confirm)
}
export async function moderateReview(reviewId: string, status: Parameters<typeof moderateReviewAction>[1]) {
  return moderateReviewAction(reviewId, status)
}
export async function markPayoutPaid(payoutId: string) {
  return markPayoutPaidAction(payoutId)
}
export async function saveSettings(input: Parameters<typeof saveSettingsAction>[0]) {
  return saveSettingsAction(input)
}
export async function saveTariff(input: Parameters<typeof saveTariffAction>[0]) {
  return saveTariffAction(input)
}
export async function createCategory(name: string, description: string) {
  return createCategoryAction(name, description)
}
export async function createFault(categoryId: string, name: string) {
  return createFaultAction(categoryId, name)
}
export async function createZone(input: Parameters<typeof createZoneAction>[0]) {
  return createZoneAction(input)
}
export async function savePermissions(input: Parameters<typeof savePermissionsAction>[0]) {
  return savePermissionsAction(input)
}

export async function updateProfile(input: Parameters<typeof updateProfileAction>[0]) {
  return updateProfileAction(input)
}
export async function saveAddress(input: Parameters<typeof saveAddressAction>[0]) {
  return saveAddressAction(input)
}
export async function setOnline(status: Parameters<typeof setOnlineAction>[0]) {
  return setOnlineAction(status)
}
export async function updateMasterSelf(input: Parameters<typeof updateMasterSelfAction>[0]) {
  return updateMasterSelfAction(input)
}
export async function markNotificationsRead() {
  return markNotificationsReadAction()
}
