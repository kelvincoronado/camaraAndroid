import { useRef, useState } from "react";
import { Alert, Button, Image, StyleSheet, Text, View } from "react-native";
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
  type CameraMode,
  type CameraType,
} from "expo-camera";
import * as MediaLibrary from "expo-media-library";
import { File } from "expo-file-system";
import { VistaVideo } from "./components/VistaVideo";

type Captura = { uri: string; tipo: "foto" | "video" };

export default function App() {
  const cameraRef = useRef<CameraView | null>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [permisoMicrofono, pedirMicrofono] = useMicrophonePermissions();

  const [facing, setFacing] = useState<CameraType>("back");
  const [modo, setModo] = useState<CameraMode>("picture");
  const [ready, setReady] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [grabando, setGrabando] = useState(false);
  const [captura, setCaptura] = useState<Captura | null>(null);

  // 1. Verificación de permisos de cámara
  if (!permission) {
    return (
      <View style={styles.center}>
        <Text>Consultando permiso...</Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <Text style={{ marginBottom: 12 }}>
          Se necesita permiso para usar la cámara.
        </Text>
        <Button title="Permitir cámara" onPress={requestPermission} />
      </View>
    );
  }

  // 2. Funciones de guardado y descarte
  async function guardarCaptura() {
    if (!captura || ocupado) return;
    setOcupado(true);
    try {
      const permiso = await MediaLibrary.requestPermissionsAsync(true);
      if (!permiso.granted) {
        Alert.alert("Permiso", "Autoriza guardar en la galería");
        return;
      }
      await MediaLibrary.Asset.create(captura.uri);
      setReady(false);
      setCaptura(null);
      Alert.alert("Guardado", "Busca el archivo en Fotos o Galería");
    } catch {
      Alert.alert("Error", "No se pudo guardar");
    } finally {
      setOcupado(false);
    }
  }

  async function descartarCaptura() {
    if (!captura || ocupado) return;
    try {
      const archivo = new File(captura.uri);
      if (archivo.exists) archivo.delete();
      setReady(false);
      setCaptura(null);
    } catch {
      Alert.alert("Error", "No se pudo descartar el archivo");
    }
  }

  // 3. Pantalla de revisión (Foto o Video en caché)
  if (captura) {
    return (
      <View style={styles.center}>
        <Text style={styles.reviewTitle}>
          {captura.tipo === "foto" ? "Revisar foto" : "Revisar video"}
        </Text>

        {captura.tipo === "foto" ? (
          <Image
            source={{ uri: captura.uri }}
            style={{ width: "100%", height: 380 }}
            resizeMode="contain"
          />
        ) : (
          <VistaVideo key={captura.uri} uri={captura.uri} />
        )}

        <View style={styles.buttonGroup}>
          <Button
            title="Guardar en galería"
            onPress={guardarCaptura}
            disabled={ocupado}
          />
          <Button
            title="Descartar"
            onPress={descartarCaptura}
            disabled={ocupado}
          />
        </View>
      </View>
    );
  }

  // 4. Funciones de control de cámara
  function cambiarLente() {
    if (grabando || ocupado) return;
    setReady(false);
    setFacing((actual) => (actual === "back" ? "front" : "back"));
  }

  function cambiarModo() {
    if (grabando || ocupado) return;
    setReady(false);
    setModo((actual) => (actual === "picture" ? "video" : "picture"));
  }

  async function tomarFoto() {
    if (!cameraRef.current || !ready || ocupado) return;
    setOcupado(true);
    try {
      const foto = await cameraRef.current.takePictureAsync();
      if (foto?.uri) setCaptura({ uri: foto.uri, tipo: "foto" });
    } catch {
      Alert.alert("Error", "No se pudo tomar la foto");
    } finally {
      setOcupado(false);
    }
  }

  async function iniciarVideo() {
    if (!cameraRef.current || !ready || grabando || ocupado) return;

    let permiso = permisoMicrofono;
    if (!permiso?.granted) permiso = await pedirMicrofono();
    if (!permiso?.granted) {
      Alert.alert("Permiso", "El video con sonido requiere micrófono");
      return;
    }

    setGrabando(true);
    try {
      const video = await cameraRef.current.recordAsync({ maxDuration: 30 });
      if (video?.uri) setCaptura({ uri: video.uri, tipo: "video" });
    } catch {
      Alert.alert("Error", "No se pudo grabar el video");
    } finally {
      setGrabando(false);
    }
  }

  function detenerVideo() {
    cameraRef.current?.stopRecording();
  }

  // 5. Vista principal de cámara
  return (
    <View style={styles.container}>
      <CameraView
        ref={cameraRef}
        style={styles.camera}
        facing={facing}
        mode={modo}
        onCameraReady={() => setReady(true)}
      />

      <Text style={styles.label}>
        {ready ? "Cámara lista" : "Iniciando..."}
      </Text>

      <View style={styles.controls}>
        <Button
          title="Cambiar frontal/posterior"
          onPress={cambiarLente}
          disabled={grabando || ocupado}
        />

        <Button
          title={modo === "picture" ? "Pasar a video" : "Pasar a foto"}
          onPress={cambiarModo}
          disabled={grabando || ocupado}
        />

        {modo === "picture" ? (
          <Button
            title="Tomar foto"
            onPress={tomarFoto}
            disabled={!ready || ocupado}
          />
        ) : (
          <Button
            title={grabando ? "Detener video" : "Grabar video"}
            onPress={grabando ? detenerVideo : iniciarVideo}
            disabled={!ready && !grabando}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#101820",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
  camera: {
    flex: 1,
  },
  label: {
    color: "white",
    textAlign: "center",
    padding: 12,
  },
  controls: {
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  reviewTitle: {
    fontSize: 18,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 12,
  },
  buttonGroup: {
    gap: 10,
    marginTop: 16,
  },
});