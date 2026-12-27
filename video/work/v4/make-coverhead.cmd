@echo off
chcp 65001 >nul
cd /d D:\LCEDA\ai-eda-revise-agent\video
set FF=node_modules\@remotion\compositor-win32-x64-msvc\ffmpeg.exe
set FP=node_modules\@remotion\compositor-win32-x64-msvc\ffprobe.exe
%FF% -y -loop 1 -framerate 30 -t 1 -i out\cover-v4.png -i out\wishlist-video-v4.mp4 -f lavfi -t 1 -i anullsrc=r=48000:cl=stereo -filter_complex "[0:v]scale=1920:1080,format=yuv420p[sil];[2:a]aresample=48000[sila];[sil][sila][1:v][1:a]concat=n=2:v=1:a=1[v][a]" -map "[v]" -map "[a]" -r 30 -c:v libx264 -preset medium -crf 17 -pix_fmt yuv420p -c:a aac -b:a 256k -ar 48000 -movflags +faststart out\wishlist-video-v4-coverhead.mp4
if errorlevel 1 exit /b 1
%FP% -v error -show_entries "format=duration,size:stream=codec_name,width,height,r_frame_rate,nb_frames" -of default=nw=1 out\wishlist-video-v4-coverhead.mp4