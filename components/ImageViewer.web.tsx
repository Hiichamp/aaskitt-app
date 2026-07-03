import React from 'react';
import { Modal, View, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { X } from 'lucide-react-native';

export default function ImageViewer({ images, imageIndex, visible, onRequestClose }: any) {
  if (!visible || !images || !images[imageIndex]) return null;
  return (
    <Modal visible={visible} transparent={true} onRequestClose={onRequestClose}>
      <View style={styles.container}>
        <TouchableOpacity style={styles.closeBtn} onPress={onRequestClose}>
          <X color="#fff" size={24} />
        </TouchableOpacity>
        <Image 
          source={{ uri: images[imageIndex].uri }} 
          style={styles.image} 
          resizeMode="contain" 
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: 'rgba(0,0,0,0.9)', justifyContent: 'center', alignItems: 'center' },
  closeBtn: { position: 'absolute', top: 20, right: 20, zIndex: 10, padding: 10, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 20 },
  image: { width: '100%', height: '100%' }
});
