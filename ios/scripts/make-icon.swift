// Draws the 1024x1024 app icon: a white kettlebell on the app's purple
// gradient. Run from ios/: swift scripts/make-icon.swift
import AppKit

let size: CGFloat = 1024
let out = "WorkoutCoach/Assets.xcassets/AppIcon.appiconset/AppIcon-1024.png"
// Opaque RGB (App Store icons may not have transparency).
let ctx = CGContext(data: nil, width: Int(size), height: Int(size), bitsPerComponent: 8, bytesPerRow: 0,
                    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)!

// Background: violet to indigo, like the site's buttons.
let colors = [NSColor(red: 0.55, green: 0.36, blue: 0.96, alpha: 1).cgColor,
              NSColor(red: 0.30, green: 0.11, blue: 0.58, alpha: 1).cgColor] as CFArray
let gradient = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 1])!
ctx.drawLinearGradient(gradient, start: CGPoint(x: 0, y: size), end: CGPoint(x: size, y: 0), options: [])

// Kettlebell: a thick handle ring with a round bell below it.
let white = NSColor.white.cgColor
ctx.setStrokeColor(white)
ctx.setFillColor(white)
ctx.setLineWidth(84)
ctx.setLineCap(.round)
// Handle: short legs into the shoulders of the bell, a wide flat top.
let handle = CGMutablePath()
handle.move(to: CGPoint(x: 330, y: 600))
handle.addCurve(to: CGPoint(x: 512, y: 850), control1: CGPoint(x: 300, y: 800), control2: CGPoint(x: 400, y: 850))
handle.addCurve(to: CGPoint(x: 694, y: 600), control1: CGPoint(x: 624, y: 850), control2: CGPoint(x: 724, y: 800))
ctx.addPath(handle)
ctx.strokePath()
// Bell: a wide ball with its bottom cut flat.
ctx.saveGState()
ctx.clip(to: CGRect(x: 0, y: 190, width: size, height: size))
ctx.fillEllipse(in: CGRect(x: 222, y: 150, width: 580, height: 560))
ctx.restoreGState()
// A little shine so the bell reads as round.
ctx.setFillColor(NSColor(red: 0.55, green: 0.36, blue: 0.96, alpha: 0.35).cgColor)
ctx.fillEllipse(in: CGRect(x: 320, y: 470, width: 90, height: 120))

let png = NSBitmapImageRep(cgImage: ctx.makeImage()!).representation(using: .png, properties: [:])!
try! png.write(to: URL(fileURLWithPath: out))
print("wrote \(out)")
