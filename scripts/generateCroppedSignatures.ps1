Add-Type -AssemblyName System.Drawing

function Generate-Cropped-Signature {
    param(
        [string]$srcFile,
        [string]$dstFile,
        [int]$cropX,
        [int]$cropY,
        [int]$cropW,
        [int]$cropH,
        [double]$paperCutoff,
        [double]$inkFull
    )

    $fullSrc = (Resolve-Path $srcFile).Path
    $origBmp = [System.Drawing.Bitmap]::FromFile($fullSrc)
    $rotated = New-Object System.Drawing.Bitmap($origBmp)
    $origBmp.Dispose()
    $rotated.RotateFlip([System.Drawing.RotateFlipType]::Rotate270FlipNone)

    Write-Host "`nProcessing $srcFile -> $dstFile"
    Write-Host "Crop Box: X=$cropX, Y=$cropY, W=$cropW, H=$cropH (Ratio: $([Math]::Round($cropW / $cropH, 2)) : 1)"

    $outBmp = New-Object System.Drawing.Bitmap($cropW, $cropH, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)

    for ($y = 0; $y -lt $cropH; $y++) {
        $srcY = $cropY + $y
        for ($x = 0; $x -lt $cropW; $x++) {
            $srcX = $cropX + $x
            $p = $rotated.GetPixel($srcX, $srcY)
            $b = $p.R * 0.299 + $p.G * 0.587 + $p.B * 0.114

            if ($b -ge $paperCutoff) {
                # Completely transparent background
                $outBmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb(0, 0, 0, 0))
            } else {
                # Smooth alpha gradient for anti-aliased stroke edges
                $alpha = [int](255.0 * ($paperCutoff - $b) / ($paperCutoff - $inkFull))
                if ($alpha -gt 255) { $alpha = 255 }
                if ($alpha -lt 1) { $alpha = 0 }

                # Enhance contrast of the original blue/black ink strokes
                $darkenFactor = [Math]::Max(0.65, $b / $paperCutoff)
                $r = [int]([Math]::Min(255, $p.R * $darkenFactor))
                $g = [int]([Math]::Min(255, $p.G * $darkenFactor))
                $blueCol = [int]([Math]::Min(255, $p.B * [Math]::Max(0.80, $darkenFactor)))

                $outBmp.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($alpha, $r, $g, $blueCol))
            }
        }
    }

    $rotated.Dispose()

    $fullDst = [System.IO.Path]::Combine((Get-Location).Path, $dstFile)
    $outBmp.Save($fullDst, [System.Drawing.Imaging.ImageFormat]::Png)
    $outBmp.Dispose()

    $fi = Get-Item $fullDst
    Write-Host ("Saved {0}: {1}x{2} ({3} KB)" -f $dstFile, $cropW, $cropH, [Math]::Round($fi.Length / 1024, 1))
}

# MNTS - M. Nagesh
# X: [575, 2145] -> W=1570, Y: [160, 1070] -> H=910
# Paper cutoff: 135 ensures all ambient shadow/paper is 100% transparent.
Generate-Cropped-Signature `
    -srcFile "public/assets/signatures/nagesh-sign.png" `
    -dstFile "public/assets/signatures/nagesh-sign-cropped.png" `
    -cropX 575 -cropY 160 -cropW 1570 -cropH 910 `
    -paperCutoff 135 -inkFull 65

# SJEM - Aruna
# X: [175, 1995] -> W=1820, Y: [200, 1490] -> H=1290
Generate-Cropped-Signature `
    -srcFile "public/assets/signatures/aruna-sign.jpg" `
    -dstFile "public/assets/signatures/aruna-sign-cropped.png" `
    -cropX 175 -cropY 200 -cropW 1820 -cropH 1290 `
    -paperCutoff 135 -inkFull 60
