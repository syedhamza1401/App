import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useAuth } from '../../contexts/AuthContext';
import { Ionicons } from '@expo/vector-icons';

const EXPO_PUBLIC_BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

const Colors = {
  primary: '#1a237e',
  accent: '#d4af37',
  success: '#2e7d32',
  warning: '#f57c00',
  background: '#f5f7fa',
  surface: '#ffffff',
  textPrimary: '#1a1a1a',
  textSecondary: '#5f6368',
  white: '#ffffff',
};

interface SalesData {
  period: string;
  total_orders: number;
  total_sales: number;
  total_received: number;
  total_pending: number;
  delivered_count: number;
  pending_delivery_count: number;
}

export default function Analytics() {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [salesData, setSalesData] = useState<SalesData | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const { token } = useAuth();

  const loadSalesData = async (selectedPeriod: string) => {
    setLoading(true);
    try {
      const response = await fetch(
        `${EXPO_PUBLIC_BACKEND_URL}/api/analytics/sales?period=${selectedPeriod}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      if (response.ok) {
        const data = await response.json();
        setSalesData(data);
      }
    } catch (error) {
      console.error('Error loading sales data:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSalesData(period);
  }, [period]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadSalesData(period);
    setRefreshing(false);
  };

  const collectionRate = salesData && salesData.total_sales > 0
    ? ((salesData.total_received / salesData.total_sales) * 100).toFixed(0)
    : '0';

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Sales Analytics</Text>
        <Text style={styles.headerSubtitle}>Track your business performance</Text>
      </View>

      {/* Period Selector */}
      <View style={styles.periodSelector}>
        {['daily', 'weekly', 'monthly'].map((p) => (
          <TouchableOpacity
            key={p}
            style={[
              styles.periodButton,
              period === p && styles.periodButtonActive,
            ]}
            onPress={() => setPeriod(p as any)}
          >
            <Text
              style={[
                styles.periodText,
                period === p && styles.periodTextActive,
              ]}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={Colors.primary} />
        </View>
      ) : salesData ? (
        <>
          {/* Total Sales Card */}
          <View style={[styles.bigCard, { backgroundColor: Colors.primary }]}>
            <Ionicons name="trending-up" size={48} color={Colors.white} />
            <Text style={styles.bigCardValue}>₹{salesData.total_sales.toFixed(2)}</Text>
            <Text style={styles.bigCardLabel}>Total Sales</Text>
            <View style={styles.bigCardBadge}>
              <Text style={styles.bigCardBadgeText}>{salesData.total_orders} Orders</Text>
            </View>
          </View>

          {/* Payment Breakdown */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Payment Breakdown</Text>
            
            <View style={styles.breakdownCard}>
              <View style={styles.breakdownHeader}>
                <Text style={styles.breakdownTitle}>Collection Rate</Text>
                <Text style={[styles.breakdownPercentage, { color: Colors.success }]}>
                  {collectionRate}%
                </Text>
              </View>

              <View style={styles.breakdownRow}>
                <View style={[styles.indicator, { backgroundColor: Colors.success }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.breakdownLabel}>Amount Received</Text>
                  <Text style={[styles.breakdownValue, { color: Colors.success }]}>
                    ₹{salesData.total_received.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.breakdownPercentageContainer}>
                  <Text style={styles.breakdownPercentageSmall}>
                    {salesData.total_sales > 0
                      ? ((salesData.total_received / salesData.total_sales) * 100).toFixed(0)
                      : '0'}%
                  </Text>
                </View>
              </View>

              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${salesData.total_sales > 0
                        ? (salesData.total_received / salesData.total_sales) * 100
                        : 0}%`,
                      backgroundColor: Colors.success,
                    },
                  ]}
                />
              </View>

              <View style={styles.breakdownRow}>
                <View style={[styles.indicator, { backgroundColor: Colors.warning }]} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.breakdownLabel}>Pending Balance</Text>
                  <Text style={[styles.breakdownValue, { color: Colors.warning }]}>
                    ₹{salesData.total_pending.toFixed(2)}
                  </Text>
                </View>
                <View style={styles.breakdownPercentageContainer}>
                  <Text style={styles.breakdownPercentageSmall}>
                    {salesData.total_sales > 0
                      ? ((salesData.total_pending / salesData.total_sales) * 100).toFixed(0)
                      : '0'}%
                  </Text>
                </View>
              </View>

              <View style={styles.progressBar}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      width: `${salesData.total_sales > 0
                        ? (salesData.total_pending / salesData.total_sales) * 100
                        : 0}%`,
                      backgroundColor: Colors.warning,
                    },
                  ]}
                />
              </View>
            </View>
          </View>

          {/* Order Stats */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Order Statistics</Text>
            <View style={styles.statsGrid}>
              <View style={[styles.statCard, { backgroundColor: Colors.primary }]}>
                <Ionicons name="cube" size={32} color={Colors.white} />
                <Text style={styles.statValue}>{salesData.total_orders}</Text>
                <Text style={styles.statLabel}>Total Orders</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: Colors.success }]}>
                <Ionicons name="checkmark-circle" size={32} color={Colors.white} />
                <Text style={styles.statValue}>{salesData.delivered_count}</Text>
                <Text style={styles.statLabel}>Delivered</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: Colors.warning }]}>
                <Ionicons name="time" size={32} color={Colors.white} />
                <Text style={styles.statValue}>{salesData.pending_delivery_count}</Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: Colors.accent }]}>
                <Ionicons name="analytics" size={32} color={Colors.primary} />
                <Text style={styles.statValue}>
                  {salesData.total_orders > 0
                    ? ((salesData.delivered_count / salesData.total_orders) * 100).toFixed(0)
                    : '0'}%
                </Text>
                <Text style={styles.statLabel}>Completion</Text>
              </View>
            </View>
          </View>

          {/* Average Order Value */}
          {salesData.total_orders > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Insights</Text>
              <View style={styles.insightCard}>
                <View style={styles.insightRow}>
                  <Text style={styles.insightLabel}>Average Order Value</Text>
                  <Text style={styles.insightValue}>
                    ₹{(salesData.total_sales / salesData.total_orders).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.insightRow}>
                  <Text style={styles.insightLabel}>Average Collection</Text>
                  <Text style={styles.insightValue}>
                    ₹{(salesData.total_received / salesData.total_orders).toFixed(2)}
                  </Text>
                </View>
                <View style={styles.insightRow}>
                  <Text style={styles.insightLabel}>Delivery Rate</Text>
                  <Text style={styles.insightValue}>
                    {((salesData.delivered_count / salesData.total_orders) * 100).toFixed(0)}%
                  </Text>
                </View>
              </View>
            </View>
          )}
        </>
      ) : (
        <View style={styles.emptyState}>
          <Ionicons name="analytics-outline" size={64} color="#CCC" />
          <Text style={styles.emptyText}>No data available</Text>
        </View>
      )}

      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  header: {
    backgroundColor: Colors.primary,
    padding: 24,
    paddingTop: 16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: Colors.white,
  },
  headerSubtitle: {
    fontSize: 16,
    color: Colors.white,
    opacity: 0.9,
    marginTop: 4,
  },
  periodSelector: {
    flexDirection: 'row',
    padding: 16,
    gap: 8,
  },
  periodButton: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  periodButtonActive: {
    backgroundColor: Colors.primary,
    borderColor: Colors.primary,
  },
  periodText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  periodTextActive: {
    color: Colors.white,
  },
  loadingContainer: {
    padding: 48,
    alignItems: 'center',
  },
  bigCard: {
    margin: 16,
    marginTop: 0,
    padding: 32,
    borderRadius: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
  },
  bigCardValue: {
    fontSize: 40,
    fontWeight: 'bold',
    color: Colors.white,
    marginTop: 12,
  },
  bigCardLabel: {
    fontSize: 16,
    color: Colors.white,
    opacity: 0.9,
    marginTop: 4,
  },
  bigCardBadge: {
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
    marginTop: 12,
  },
  bigCardBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.white,
  },
  section: {
    padding: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    marginBottom: 16,
  },
  breakdownCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  breakdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  breakdownTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  breakdownPercentage: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  breakdownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  indicator: {
    width: 4,
    height: 40,
    borderRadius: 2,
  },
  breakdownLabel: {
    fontSize: 14,
    color: Colors.textSecondary,
  },
  breakdownValue: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 4,
  },
  breakdownPercentageContainer: {
    backgroundColor: Colors.background,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  breakdownPercentageSmall: {
    fontSize: 14,
    fontWeight: '600',
    color: Colors.textSecondary,
  },
  progressBar: {
    height: 8,
    backgroundColor: Colors.background,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 16,
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statCard: {
    flex: 1,
    minWidth: '47%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  statValue: {
    fontSize: 32,
    fontWeight: 'bold',
    color: Colors.white,
    marginTop: 8,
  },
  statLabel: {
    fontSize: 13,
    color: Colors.white,
    marginTop: 4,
    opacity: 0.95,
  },
  insightCard: {
    backgroundColor: Colors.surface,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  insightRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.background,
  },
  insightLabel: {
    fontSize: 15,
    color: Colors.textSecondary,
  },
  insightValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: Colors.textPrimary,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyText: {
    fontSize: 18,
    color: Colors.textSecondary,
    marginTop: 16,
  },
});
