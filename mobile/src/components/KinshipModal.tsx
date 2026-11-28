import React from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { KinshipDetails } from '../types';

interface KinshipModalProps {
  visible: boolean;
  onClose: () => void;
  kinship: KinshipDetails | null;
  otherUserName: string;
}

export const KinshipModal: React.FC<KinshipModalProps> = ({
  visible,
  onClose,
  kinship,
  otherUserName
}) => {
  if (!kinship) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Kinship & Lineage</Text>
              <Text style={styles.subtitle}>Shared path with {otherUserName}</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={22} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} contentContainerStyle={{ gap: 14, paddingBottom: 20 }}>
            <View style={styles.banner}>
              <Ionicons name="git-merge-outline" size={20} color="#166534" />
              <View style={{ flex: 1 }}>
                <Text style={styles.bannerLabel}>Computed Kinship</Text>
                <Text style={styles.bannerTitle}>{kinship.kinshipRelationship}</Text>
                <Text style={styles.bannerMeta}>Generational distance: {kinship.totalDistance} degrees</Text>
              </View>
            </View>

            {kinship.commonMemberName && (
              <View style={styles.lcaCard}>
                <Text style={styles.lcaBadge}>Lowest Common Member</Text>
                <Text style={styles.lcaName}>{kinship.commonMemberName}</Text>
                {kinship.commonMemberBirthYear ? (
                  <Text style={styles.lcaYear}>Born c. {kinship.commonMemberBirthYear}</Text>
                ) : null}
              </View>
            )}

            <View style={styles.pathCard}>
              <Text style={styles.pathTitle}>Your Lineage ({kinship.depthUser1} gens to LCA)</Text>
              {kinship.pathUser1.map((p, idx) => (
                <View key={p.id} style={styles.pathRow}>
                  <View style={[styles.dot, idx === kinship.pathUser1.length - 1 && styles.dotLca]} />
                  <Text style={styles.pathName}>{p.name}</Text>
                  <Text style={styles.pathRel}>{p.relation}</Text>
                </View>
              ))}
            </View>

            <View style={styles.pathCard}>
              <Text style={styles.pathTitle}>{otherUserName}'s Lineage ({kinship.depthUser2} gens to LCA)</Text>
              {kinship.pathUser2.map((p, idx) => (
                <View key={p.id} style={styles.pathRow}>
                  <View style={[styles.dot, idx === kinship.pathUser2.length - 1 && styles.dotLca]} />
                  <Text style={styles.pathName}>{p.name}</Text>
                  <Text style={styles.pathRel}>{p.relation}</Text>
                </View>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(15, 23, 42, 0.5)', justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    paddingTop: 14
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#e2e8f0'
  },
  title: { fontSize: 17, fontWeight: '700', color: '#0f172a' },
  subtitle: { fontSize: 12.5, color: '#64748b', marginTop: 2 },
  closeBtn: { padding: 4 },
  body: { paddingHorizontal: 18, paddingTop: 14 },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#f0fdf4',
    borderColor: '#bbf7d0',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12
  },
  bannerLabel: { fontSize: 10, fontWeight: '700', color: '#15803d', textTransform: 'uppercase' },
  bannerTitle: { fontSize: 15, fontWeight: '700', color: '#14532d', marginTop: 2 },
  bannerMeta: { fontSize: 12, color: '#166534', marginTop: 2 },
  lcaCard: {
    backgroundColor: '#fffbeb',
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center'
  },
  lcaBadge: { fontSize: 10, fontWeight: '700', color: '#92400e', textTransform: 'uppercase' },
  lcaName: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginTop: 4 },
  lcaYear: { fontSize: 12, color: '#64748b', marginTop: 2 },
  pathCard: {
    backgroundColor: '#f8fafc',
    borderColor: '#e2e8f0',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    gap: 8
  },
  pathTitle: { fontSize: 12, fontWeight: '700', color: '#334155' },
  pathRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#94a3b8' },
  dotLca: { backgroundColor: '#d97706' },
  pathName: { flex: 1, fontSize: 13, fontWeight: '600', color: '#0f172a' },
  pathRel: { fontSize: 11.5, color: '#64748b' }
});
