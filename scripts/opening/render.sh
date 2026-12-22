#!/bin/bash
# The four pictures of the launch screen. Needs: pip install "bpy==5.2.6" numpy scipy pillow. About half an hour on 4 cores.
# bash scripts/opening/render.sh   (from the root of the repository; working files go to ./work, which git ignores)
set -e
H=scripts/opening; python3 $H/terrain.py
C="cz=170 haze=26000 saz=145"; P="fov=28 pitch=1 w=1080 h=2160"; W="fov=50 pitch=-3 pd=6.0 edge=7.6 yel=1100 w=2200 h=1375"
DAY="sel=30 sun=4.6 sky=.14 hazec=c4dcea spp=72"; DAWN="sel=30 sun=0 sky=.10 hazec=b9cbd8 spp=40"
python3 $H/scene.py $C $P $DAY out=work/f-phone-day.png; python3 $H/scene.py $C $W $DAY out=work/f-wide-day.png
python3 $H/scene.py $C $P $DAWN out=work/f-phone-dawn.png; python3 $H/scene.py $C $W $DAWN out=work/f-wide-dawn.png
python3 $H/sky.py work public/brand
