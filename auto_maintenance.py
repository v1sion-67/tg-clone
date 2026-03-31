import os
import shutil
import time

def monitor_storage(path='/', threshold=90):
    """
    Автоматическая очистка кэша при заполнении диска > 90%.
    """
    total, used, free = shutil.disk_usage(path)
    percent_used = (used / total) * 100
    
    print(f"Current storage usage: {percent_used:.2f}%")
    
    if percent_used > threshold:
        print("Threshold exceeded! Starting maintenance...")
        clear_cache()

def clear_cache():
    cache_dirs = [
        '/tmp/ultima_cache',
        './uploads/temp'
    ]
    
    for directory in cache_dirs:
        if os.path.exists(directory):
            print(f"Clearing {directory}...")
            shutil.rmtree(directory)
            os.makedirs(directory)

if __name__ == "__main__":
    while True:
        monitor_storage()
        time.sleep(3600) # Проверка каждый час
