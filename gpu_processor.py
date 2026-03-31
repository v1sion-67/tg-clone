import subprocess
import os

def process_video_nvenc(input_path, output_path):
    """
    Обработка видео через FFmpeg с использованием NVIDIA NVENC (RTX 4070).
    """
    command = [
        'ffmpeg',
        '-hwaccel', 'cuda',
        '-hwaccel_output_format', 'cuda',
        '-i', input_path,
        '-c:v', 'h264_nvenc',
        '-preset', 'p6',
        '-tune', 'hq',
        '-b:v', '5M',
        '-maxrate:v', '10M',
        '-bufsize:v', '20M',
        '-c:a', 'aac',
        '-b:a', '192k',
        output_path,
        '-y'
    ]
    
    try:
        subprocess.run(command, check=True)
        print(f"Video processed successfully: {output_path}")
    except subprocess.CalledProcessError as e:
        print(f"Error processing video: {e}")

def transcribe_voice_cuda(audio_path):
    """
    Транскрибация через Faster-Whisper на CUDA ядрах.
    """
    from faster_whisper import WhisperModel
    
    model_size = "large-v3"
    # Run on GPU with FP16
    model = WhisperModel(model_size, device="cuda", compute_type="float16")
    
    segments, info = model.transcribe(audio_path, beam_size=5)
    
    text = ""
    for segment in segments:
        text += segment.text + " "
        
    return text.strip()

if __name__ == "__main__":
    # Пример вызова
    # process_video_nvenc('input.mp4', 'output_optimized.mp4')
    pass
