import PDFDocument from 'pdfkit';
export function generatePdfReport(scan) {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ margin: 50 });
            const chunks = [];
            doc.on('data', (chunk) => chunks.push(chunk));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            // Title & Header
            doc.fillColor('#1A1523')
                .fontSize(24)
                .text('OWASP ZAP Security Vulnerability Report', { align: 'center' })
                .moveDown();
            // Scan Information Box
            doc.fontSize(12)
                .fillColor('#333333')
                .text(`Target URL: ${scan.url}`)
                .text(`Scan ID: ${scan.uuid}`)
                .text(`Started At: ${new Date(scan.startedAt).toLocaleString()}`)
                .text(`Completed At: ${scan.completedAt ? new Date(scan.completedAt).toLocaleString() : 'N/A'}`)
                .moveDown();
            // Divider line
            doc.moveTo(50, doc.y).lineTo(550, doc.y).stroke('#CCCCCC').moveDown();
            // Summary Table / Overview
            doc.fontSize(16).fillColor('#1A1523').text('Executive Summary', { underline: true }).moveDown(0.5);
            doc.fontSize(12)
                .fillColor('#D32F2F').text(`High Risk: ${scan.summary.high}`)
                .fillColor('#F57C00').text(`Medium Risk: ${scan.summary.medium}`)
                .fillColor('#FBC02D').text(`Low Risk: ${scan.summary.low}`)
                .fillColor('#1976D2').text(`Informational: ${scan.summary.info}`)
                .moveDown();
            // Detailed Vulnerabilities List
            doc.fontSize(16).fillColor('#1A1523').text('Detailed Findings', { underline: true }).moveDown(0.5);
            if (!scan.alerts || scan.alerts.length === 0) {
                doc.fontSize(12).fillColor('#2E7D32').text('No vulnerabilities identified in this scan!').moveDown();
            }
            else {
                scan.alerts.forEach((alert, idx) => {
                    doc.font('Helvetica-Bold')
                        .fontSize(13)
                        .fillColor('#111827')
                        .text(`${idx + 1}. ${alert.name || alert.alert}`);
                    doc.font('Helvetica')
                        .fontSize(10)
                        .fillColor(getRiskColor(alert.risk))
                        .text(`Risk: ${alert.risk || 'Unknown'} | Confidence: ${alert.confidence || 'Unknown'}`);
                    doc.fillColor('#4B5563')
                        .text(`URL: ${alert.url}`)
                        .moveDown(0.2);
                    if (alert.description) {
                        doc.fillColor('#374151').text(`Description: ${alert.description}`);
                    }
                    if (alert.solution) {
                        doc.fillColor('#047857').text(`Solution: ${alert.solution}`);
                    }
                    doc.moveDown();
                });
            }
            doc.end();
        }
        catch (err) {
            reject(err);
        }
    });
}
function getRiskColor(risk) {
    switch (risk?.toLowerCase()) {
        case 'high':
            return '#D32F2F';
        case 'medium':
            return '#F57C00';
        case 'low':
            return '#FBC02D';
        default:
            return '#1976D2';
    }
}
