import * as ImagePicker from 'expo-image-picker';
import { SymbolView } from 'expo-symbols';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PinPad } from '@/components/pin-pad';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { api } from '@/lib/api';
import { API_ROUTES } from '@/lib/config';
import { verifyEmployeePin } from '@/lib/employees';
import type { Product } from '@/types/inventory';

type ProductFormModalProps = {
  storeId: number;
  product?: Product | null;
  zones: string[];
  categories: string[];
  onClose: () => void;
  onSaved: () => void;
};

function ChipPicker({
  options,
  value,
  onSelect,
  onAddNew,
  addLabel,
}: {
  options: string[];
  value: string;
  onSelect: (v: string) => void;
  onAddNew: (v: string) => void;
  addLabel: string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [adding, setAdding] = useState(false);
  const [newValue, setNewValue] = useState('');

  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {options.map((option) => {
          const active = option === value;
          return (
            <Pressable
              key={option}
              onPress={() => onSelect(option)}
              style={[
                styles.chip,
                { backgroundColor: active ? theme.text : theme.backgroundElement },
              ]}>
              <ThemedText type="small" style={active ? { color: theme.background } : undefined}>
                {option}
              </ThemedText>
            </Pressable>
          );
        })}
        <Pressable
          onPress={() => setAdding((v) => !v)}
          style={[styles.chip, styles.addChip, { borderColor: theme.backgroundElement }]}>
          <SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} tintColor={theme.textSecondary} size={12} />
          <ThemedText type="small" themeColor="textSecondary">
            {addLabel}
          </ThemedText>
        </Pressable>
      </ScrollView>

      {adding && (
        <View style={styles.addRow}>
          <TextInput
            placeholder={t('productForm.newValuePlaceholder')}
            placeholderTextColor={theme.textSecondary}
            value={newValue}
            onChangeText={setNewValue}
            style={[styles.addInput, { backgroundColor: theme.backgroundElement, color: theme.text }]}
          />
          <Pressable
            style={[styles.addConfirm, { backgroundColor: theme.text }]}
            onPress={() => {
              const trimmed = newValue.trim();
              if (!trimmed) return;
              onAddNew(trimmed);
              setNewValue('');
              setAdding(false);
            }}>
            <ThemedText type="smallBold" style={{ color: theme.background }}>
              {t('common.add')}
            </ThemedText>
          </Pressable>
        </View>
      )}
    </View>
  );
}

export function ProductFormModal({
  storeId,
  product,
  zones,
  categories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const isEditing = !!product;

  const [name, setName] = useState(product?.name ?? '');
  const [zone, setZone] = useState(product?.zone ?? zones[0] ?? '');
  const [zoneOptions, setZoneOptions] = useState<string[]>(zones);
  const [category, setCategory] = useState(product?.category ?? categories[0] ?? '');
  const [categoryOptions, setCategoryOptions] = useState<string[]>(categories);
  const [stock, setStock] = useState(product ? String(product.stock) : '');
  const [minStock, setMinStock] = useState(product ? String(product.minStock) : '');
  const [unit, setUnit] = useState(product?.unit ?? '');
  const [image, setImage] = useState(product?.image ?? '');
  const [isFresh, setIsFresh] = useState(product?.isFresh ?? false);
  const [parLevel, setParLevel] = useState(product?.parLevel != null ? String(product.parLevel) : '');
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // `product.image` here is only the small list thumbnail — fetch the
    // full-resolution photo so re-saving without changing it doesn't downgrade it.
    if (!product) return;
    let cancelled = false;
    api.get<Product>(API_ROUTES.productById(product.id)).then(({ data }) => {
      if (cancelled) return;
      setImage(data.image ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [product]);

  async function handlePickImage() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(t('productForm.imagePermissionTitle'), t('productForm.imagePermissionMessage'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      base64: true,
      quality: 0.5,
    });
    if (!result.canceled && result.assets[0]?.base64) {
      setImage(`data:image/jpeg;base64,${result.assets[0].base64}`);
    }
  }

  async function handleSubmit() {
    if (!name.trim() || !unit.trim()) {
      Alert.alert(t('productForm.missingFieldsTitle'), t('productForm.missingFieldsMessage'));
      return;
    }
    if (pin.length !== 4) {
      setPinError(t('productForm.pinIncompleteError'));
      return;
    }

    setIsSubmitting(true);
    try {
      await verifyEmployeePin(pin, storeId);

      const payload = {
        name: name.trim(),
        category,
        zone,
        stock: Number(stock) || 0,
        minStock: Number(minStock) || 0,
        unit: unit.trim(),
        image,
        isFresh,
        parLevel: parLevel ? Number(parLevel) : null,
      };

      if (isEditing && product) {
        await api.put(API_ROUTES.productById(product.id), payload);
      } else {
        await api.post(API_ROUTES.products, { ...payload, storeId });
      }

      onSaved();
      onClose();
    } catch (error) {
      setPinError(error instanceof Error ? error.message : t('common.pinInvalid'));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ThemedView style={styles.container}>
        <SafeAreaView style={styles.safeArea}>
          <View style={styles.header}>
            <ThemedText type="smallBold" style={styles.headerTitle}>
              {isEditing ? t('productForm.editTitle') : t('productForm.createTitle')}
            </ThemedText>
            <Pressable onPress={onClose} hitSlop={12}>
              <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor={theme.text} size={20} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                {t('productForm.nameLabel')}
              </ThemedText>
              <TextInput
                placeholder={t('productForm.nameLabel')}
                placeholderTextColor={theme.textSecondary}
                value={name}
                onChangeText={setName}
                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
              />
            </View>

            <View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                {t('productForm.zoneLabel')}
              </ThemedText>
              <ChipPicker
                options={zoneOptions}
                value={zone}
                onSelect={setZone}
                addLabel={t('productForm.addZone')}
                onAddNew={(v) => {
                  setZoneOptions((prev) => [...prev, v]);
                  setZone(v);
                }}
              />
            </View>

            <View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                {t('productForm.categoryLabel')}
              </ThemedText>
              <ChipPicker
                options={categoryOptions}
                value={category}
                onSelect={setCategory}
                addLabel={t('productForm.addCategory')}
                onAddNew={(v) => {
                  setCategoryOptions((prev) => [...prev, v]);
                  setCategory(v);
                }}
              />
            </View>

            <View style={styles.row}>
              <View style={styles.rowItem}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                  {t('productForm.stockLabel')}
                </ThemedText>
                <TextInput
                  placeholder="0"
                  placeholderTextColor={theme.textSecondary}
                  value={stock}
                  onChangeText={setStock}
                  keyboardType="decimal-pad"
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>
              <View style={styles.rowItem}>
                <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                  {t('productForm.unitLabel')}
                </ThemedText>
                <TextInput
                  placeholder={t('productForm.unitPlaceholder')}
                  placeholderTextColor={theme.textSecondary}
                  value={unit}
                  onChangeText={setUnit}
                  style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
                />
              </View>
            </View>

            <View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                {t('productForm.minStockLabel')}
              </ThemedText>
              <TextInput
                placeholder="0"
                placeholderTextColor={theme.textSecondary}
                value={minStock}
                onChangeText={setMinStock}
                keyboardType="decimal-pad"
                style={[styles.input, { backgroundColor: theme.backgroundElement, color: theme.text }]}
              />
            </View>

            <View style={[styles.freshCard, { backgroundColor: '#1B9C571A' }]}>
              <View style={styles.freshRow}>
                <ThemedText type="small">{t('productForm.freshLabel')}</ThemedText>
                <Switch
                  value={isFresh}
                  onValueChange={setIsFresh}
                  trackColor={{ true: '#1B9C57' }}
                />
              </View>
              {isFresh && (
                <TextInput
                  placeholder={t('productForm.parLevelPlaceholder', { unit: unit || t('productForm.parLevelUnitFallback') })}
                  placeholderTextColor={theme.textSecondary}
                  value={parLevel}
                  onChangeText={setParLevel}
                  keyboardType="decimal-pad"
                  style={[styles.input, { backgroundColor: theme.background, color: theme.text }]}
                />
              )}
            </View>

            <View>
              <ThemedText type="small" themeColor="textSecondary" style={styles.label}>
                {t('productForm.imageLabel')}
              </ThemedText>
              <View style={styles.imageRow}>
                {image ? (
                  <View>
                    <Image source={{ uri: image }} style={styles.imagePreview} />
                    <Pressable
                      style={styles.imageRemove}
                      onPress={() => setImage('')}
                      hitSlop={8}>
                      <SymbolView name={{ ios: 'xmark', android: 'close', web: 'close' }} tintColor="#ffffff" size={12} />
                    </Pressable>
                  </View>
                ) : null}
                <Pressable
                  style={[styles.imagePickButton, { backgroundColor: theme.backgroundElement }]}
                  onPress={handlePickImage}>
                  <SymbolView name={{ ios: 'photo', android: 'image', web: 'image' }} tintColor={theme.textSecondary} size={16} />
                  <ThemedText type="small">{image ? t('productForm.changeImage') : t('productForm.pickImage')}</ThemedText>
                </Pressable>
              </View>
            </View>

            <View style={[styles.pinSection, { backgroundColor: '#D930250D' }]}>
              <ThemedText type="smallBold" style={styles.pinLabel}>
                {t('productForm.pinSectionLabel')}
              </ThemedText>
              <PinPad value={pin} onChange={(v) => { setPin(v); setPinError(''); }} error={!!pinError} />
              {!!pinError && (
                <ThemedText type="small" style={styles.pinError}>
                  {pinError}
                </ThemedText>
              )}
            </View>

            <Pressable
              style={[styles.submit, { backgroundColor: theme.text }]}
              onPress={handleSubmit}
              disabled={isSubmitting}>
              <ThemedText type="smallBold" style={{ color: theme.background }}>
                {isSubmitting ? t('productForm.saving') : isEditing ? t('productForm.saveEdit') : t('productForm.saveNew')}
              </ThemedText>
            </Pressable>
          </ScrollView>
        </SafeAreaView>
      </ThemedView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.three,
  },
  headerTitle: {
    fontSize: 17,
  },
  form: {
    paddingHorizontal: Spacing.four,
    paddingBottom: Spacing.six,
    gap: Spacing.three,
  },
  label: {
    marginBottom: Spacing.one,
  },
  input: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.three,
    fontSize: 16,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  rowItem: {
    flex: 1,
  },
  chipRow: {
    gap: Spacing.two,
    paddingVertical: 2,
  },
  chip: {
    borderRadius: Spacing.four,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  addRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    marginTop: Spacing.two,
  },
  addInput: {
    flex: 1,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    fontSize: 14,
  },
  addConfirm: {
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
  },
  freshCard: {
    borderRadius: Spacing.three,
    padding: Spacing.three,
    gap: Spacing.two,
  },
  freshRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.three,
  },
  imagePreview: {
    width: 56,
    height: 56,
    borderRadius: Spacing.two,
  },
  imageRemove: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#00000099',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePickButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.one,
    borderRadius: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
  },
  pinSection: {
    borderRadius: Spacing.three,
    padding: Spacing.four,
    alignItems: 'center',
  },
  pinLabel: {
    color: '#D93025',
    marginBottom: Spacing.three,
  },
  pinError: {
    color: '#D93025',
    marginTop: Spacing.two,
  },
  submit: {
    borderRadius: Spacing.three,
    paddingVertical: Spacing.three,
    alignItems: 'center',
    marginTop: Spacing.two,
  },
});
