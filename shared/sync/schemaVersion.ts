/**
 * Panelin `sync_pull` çağrısında gönderdiği istemci şema sürümü (K5 kapısı). Tabletin `CURRENT_SCHEMA_VERSION`ı ile
 * aynı olmalı; tablette test bunu doğrular. Tablete migration eklenince bu sabit eşlemeyle aynı commit'te güncellenir.
 */
export const CLOUD_SCHEMA_VERSION = 30;
