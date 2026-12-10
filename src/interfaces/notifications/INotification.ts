export interface INotification {
  notification_id: string;
  notification_type: string;
  title: string;
  text: string;
  created_at: number;
  link: string | null;
  related_entity_type: string | null;
  related_entity_id: string | null;
  viewed: boolean;
  viewed_at: number | null;
}

export interface INotificationListResponse {
  items: INotification[];
  offset: number;
  limit: number;
}

export type NotificationPlatform = "web";

export interface INotificationSubscription {
  subscription_id: string;
  platform: NotificationPlatform;
  active: boolean;
  created_at: number;
  updated_at: number;
  revoked_at?: number | null;
}

export interface INotificationSubscriptionListResponse {
  items: INotificationSubscription[];
  offset: number;
  limit: number;
}

export interface IRegisterNotificationSubscriptionVariables {
  platform: NotificationPlatform;
  token: string;
}

export interface IAdminNotificationsVariables {
  userId: string;
  offset?: number;
  limit?: number;
}

export interface IAdminMailingsVariables {
  offset?: number;
  limit?: number;
  search?: string;
  recipient_id?: string;
  date_from?: number;
  date_to?: number;
}

export interface IAdminMailing {
  mailing_id: string;
  notification_type: string;
  title: string;
  text: string;
  created_at: number;
  author_id: string | null;
  author_name: string | null;
  total_count: number;
  read_count: number;
  unread_count: number;
}

export interface IAdminMailingsResponse {
  items: IAdminMailing[];
  offset: number;
  limit: number;
}

export interface IAdminMailingRecipient {
  notification_id: string;
  user_id: string;
  user_name: string;
  viewed: boolean;
  viewed_at: number | null;
}

export interface IAdminMailingRecipientsResponse {
  items: IAdminMailingRecipient[];
  offset: number;
  limit: number;
}

export interface IAdminSubscriptionsVariables {
  userId: string;
  offset?: number;
  limit?: number;
}

export interface IBulkNotificationVariables {
  recipient_user_ids: string[];
  title: string;
  text: string;
  link?: string;
  idempotency_key: string;
}
